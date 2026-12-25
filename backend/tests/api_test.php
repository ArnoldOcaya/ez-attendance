<?php
declare(strict_types=1);

// End-to-end API test. It changes data, so point it at a scratch database freshly loaded with --seed.
// Start that server with QR_SECONDS=3 to avoid waiting for real codes to expire:
//   php tests/api_test.php http://127.0.0.1:8000

PHP_SAPI === 'cli' || exit;
$base = rtrim($argv[1] ?? 'http://127.0.0.1:8090', '/');
$failed = 0;

function call(string $method, string $path, ?string $token = null, mixed $body = null): array
{
    global $base;
    $curl = curl_init($base . $path);
    curl_setopt_array($curl, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $token ? ["Authorization: Bearer $token"] : []),
    ]);
    if ($body !== null) {
        curl_setopt($curl, CURLOPT_POSTFIELDS, is_string($body) ? $body : json_encode($body));
    }
    $response = curl_exec($curl);
    return [curl_getinfo($curl, CURLINFO_HTTP_CODE), json_decode((string) $response, true) ?? $response];
}

function check(string $name, bool $ok, mixed $detail = null): void
{
    global $failed;
    echo ($ok ? 'ok    ' : 'FAIL  ') . $name . ($ok ? '' : ' ' . json_encode($detail)) . "\n";
    $failed += $ok ? 0 : 1;
}

function status(string $name, int $expected, array $result): array
{
    check($name, $result[0] === $expected, $result);
    return is_array($result[1]) ? $result[1] : [];
}

function signIn(string $username, string $password): string
{
    return call('POST', '/auth/login', null, compact('username', 'password'))[1]['token'] ?? '';
}

status('health', 200, call('GET', '/health'));
status('unknown route', 404, call('GET', '/nope'));
status('source files are not served', 404, call('GET', '/../src/auth.php'));
status('invalid JSON', 400, call('POST', '/auth/login', null, '{bad'));
status('missing password', 422, call('POST', '/auth/login', null, ['username' => 'x']));
status('non-string username', 422, call('POST', '/auth/login', null, ['username' => ['x'], 'password' => 'y']));
status('SQL injection is just a wrong password', 401, call('POST', '/auth/login', null, ['username' => "' OR 1=1 --", 'password' => "' OR 1=1 --"]));

$login = status('lecturer signs in, email case ignored', 200, call('POST', '/auth/login', null, ['username' => 'JohnDoe@example.com', 'password' => 'password1']));
$john = $login['token'] ?? '';
check('login never returns a hash', !str_contains(json_encode($login), '$2y$'));
check('login returns the role', ($login['user']['role'] ?? '') === 'lecturer', $login);
$jane = signIn('janesmith@example.com', 'password2');
$grace = signIn('2101000262', 'password1');
$bob = signIn('2101000264', 'password3');
$admin = signIn('alice.thompson@example.com', 'password4');
$old = '?semester=1'; // the 2024 semester in the demo data
$today = date('Y-m-d');

foreach (['/me', '/course-units', '/attendance', '/apologies', '/course-units/1/students', '/reports/monthly?month=2024-05', '/semesters', '/admin'] as $path) {
    status("$path needs a token", 401, call('GET', $path));
}
status('forged token', 401, call('GET', '/me', str_repeat('a', 64)));
status('student cannot list students', 403, call('GET', '/course-units/1/students', $grace));
status('student cannot start a class', 403, call('POST', '/classes', $grace, ['courseUnitId' => 1]));
status('lecturer cannot scan', 403, call('POST', '/attendance/scan', $john, ['code' => 'x']));

$units = status('lecturer course units', 200, call('GET', '/course-units', $john));
check('only their own units', array_column($units['courseUnits'] ?? [], 'id') === [4, 1], $units);
$students = status('student list', 200, call('GET', '/course-units/1/students', $john));
check('no duplicates or hashes in the list', count($students['students']) === count(array_unique(array_column($students['students'], 'id')))
    && !str_contains(json_encode($students), '$2y$'));
status("another lecturer's unit is hidden", 404, call('GET', '/course-units/2/students', $john));
status('huge id', 404, call('GET', '/course-units/9999999999/students', $john));

$may = status('monthly report', 200, call('GET', '/reports/monthly?month=2024-05', $john));
$row = array_column($may['courseUnits'], null, 'id')[1] ?? [];
$graceRow = array_column($row['students'] ?? [], null, 'id')[1] ?? [];
check('May 2024 unit 1: 4 classes, Grace attended 1', ($row['totalClasses'] ?? 0) === 4 && ($graceRow['attended'] ?? 0) === 1 && $graceRow['missed'] === 3, $row);
check('empty month', status('month without classes', 200, call('GET', '/reports/monthly?month=2023-01', $john))['courseUnits'] === []);
status('bad month', 422, call('GET', '/reports/monthly?month=2024-13', $john));

// Changing QR codes
$classId = status('start class', 200, call('POST', '/classes', $john, ['courseUnitId' => 1]))['class']['id'];
check('starting again resumes the open class', call('POST', '/classes', $john, ['courseUnitId' => 1])[1]['class']['id'] === $classId);
status("cannot start another lecturer's unit", 404, call('POST', '/classes', $john, ['courseUnitId' => 2]));
status('students cannot fetch codes', 403, call('GET', "/classes/$classId/qr", $grace));
status('other lecturers cannot fetch codes', 404, call('GET', "/classes/$classId/qr", $jane));
$qr = status('fetch codes', 200, call('GET', "/classes/$classId/qr", $john));
$codes = $qr['codes'];
$scan = fn(string $token, string $code, bool $offline = false) => call('POST', '/attendance/scan', $token, ['code' => $code] + ($offline ? ['offline' => true] : []));
check('the secret is never sent', count(array_unique($codes)) === count($codes) && array_keys($qr) === ['success', 'codes', 'period', 'elapsed'], $qr);
status('a code from the future', 410, $scan($grace, $codes[5]));
status('a code from the future, claiming to be offline', 410, $scan($grace, $codes[5], true));
status('tampered code', 404, $scan($grace, substr($codes[0], 0, -1) . (str_ends_with($codes[0], '0') ? '1' : '0')));
status('code moved to another class', 404, $scan($grace, preg_replace('/^EZ1\.\d+/', 'EZ1.7', $codes[0])));
status('not a class code', 404, $scan($grace, 'https://example.com'));
status('not on the class list', 403, $scan($bob, $codes[0]));
$codes = call('GET', "/classes/$classId/qr", $john)[1]['codes'];
$first = status('student scans', 200, $scan($grace, $codes[0]));
check('counted at once', $first['alreadyMarked'] === false && $first['needsApproval'] === false, $first);
check('second scan is not counted again', $scan($grace, $codes[0])[1]['alreadyMarked'] === true);

$david = signIn('2101000266', 'password5');
$charlie = signIn('2101000265', 'password4');
usleep((int) (($qr['period'] * 2 + 0.5) * 1e6));
status('a photo of an old code does not work', 410, $scan($david, $codes[0]));
$late = status('offline scan sent later', 200, $scan($david, $codes[0], true));
check('waits for the lecturer', $late['needsApproval'] === true, $late);
$scan($charlie, $codes[0], true);
$roll = fn() => array_column(call('GET', "/classes/$classId/roll", $john)[1]['students'], null, 'id');
$before = $roll();
check('late scans are shown but not counted', $before[5]['method'] === null && $before[5]['scannedAt'] !== null, $before[5]);
$list = status('class list', 200, call('GET', '/course-units/1/classes', $john))['classes'];
check('counts present and late scans', $list[0]['present'] === 1 && $list[0]['lateScans'] === 2 && $list[0]['open'] === true, $list);
status('student cannot accept their own scan', 403, call('POST', "/classes/$classId/attendance", $david, ['studentIds' => [5]]));
status('accept late scan', 200, call('POST', "/classes/$classId/attendance", $john, ['studentIds' => [5]]));
status('reject late scan', 200, call('POST', "/classes/$classId/late-scans/4/reject", $john, []));
$scan($charlie, $codes[0], true);
$after = $roll();
check('accepted counts, rejected stays rejected', $after[5]['method'] === 'offline' && $after[4]['method'] === null && $after[4]['scannedAt'] === null, [$after[5], $after[4]]);

// Corrections
$marked = status('manual roll call', 200, call('POST', "/classes/$classId/attendance", $john, ['studentIds' => [1, 4, 3]]));
check('skips the already marked and those not on the list', $marked['marked'] === 1, $marked);
status('empty roll call', 422, call('POST', "/classes/$classId/attendance", $john, ['studentIds' => []]));
status('undo a mark', 200, call('POST', "/classes/$classId/attendance/4/remove", $john, []));
check('it is gone', $roll()[4]['method'] === null);
foreach (['roll' => null, 'end' => [], 'attendance/1/remove' => [], 'late-scans/4/reject' => []] as $action => $body) {
    status("another lecturer: $action", 404, call($body === null ? 'GET' : 'POST', "/classes/$classId/$action", $jane, $body));
}
status('correct a class from an old semester', 200, call('POST', '/classes/7/attendance', $john, ['studentIds' => [7]]));
status('and undo it', 200, call('POST', '/classes/7/attendance/7/remove', $john, []));

check('an open class does not count yet', call('GET', '/attendance', $charlie)[1]['courseUnits'][0]['totalClasses'] === 0);
$fresh = call('GET', "/classes/$classId/qr", $john)[1]['codes'][0];
status('end class', 200, call('POST', "/classes/$classId/end", $john, []));
status('no codes after the end', 410, call('GET', "/classes/$classId/qr", $john));
status('scan after the end', 410, $scan($charlie, $fresh));

// Records, semesters and warnings
$record = fn(string $token, string $query = '') => array_column(call('GET', "/attendance$query", $token)[1]['courseUnits'] ?? [], null, 'id');
check('this semester starts fresh', $record($grace)[1]['totalClasses'] === 1 && $record($grace)[1]['percentage'] === 100, $record($grace));
$past = $record($grace, $old)[1];
check('old semester is kept', $past['totalClasses'] === 4 && $past['attended'] === 1 && $past['percentage'] === 25 && $past['low'] === true, $past);
$full = status('unit attendance', 200, call('GET', "/course-units/1/attendance$old", $john));
check('lecturer sees the same numbers', array_column($full['courseUnit']['students'], 'percentage', 'id')[1] === 25 && $full['requiredPercentage'] === 75, $full);
check('no classes means no percentage and no warning', $record($grace)[2]['percentage'] === null && $record($grace)[2]['low'] === false);
status('unknown semester', 404, call('GET', '/attendance?semester=99', $grace));
status('bad semester', 422, call('GET', '/attendance?semester=x', $grace));

// Apologies
$apology = ['courseUnitId' => 1, 'absentOn' => $today, 'reason' => 'Unwell <b>today</b>'];
status('send apology', 200, call('POST', '/apologies', $charlie, $apology));
status('send again to change the reason', 200, call('POST', '/apologies', $charlie, ['reason' => 'Clinic'] + $apology));
status('apology needs a reason', 422, call('POST', '/apologies', $charlie, ['reason' => '  '] + $apology));
status('apology needs a real date', 422, call('POST', '/apologies', $charlie, ['absentOn' => '2026-02-30'] + $apology));
status('apology outside the semester', 422, call('POST', '/apologies', $charlie, ['absentOn' => '2024-05-25'] + $apology));
status('apology for a unit not taken', 404, call('POST', '/apologies', $grace, ['courseUnitId' => 5] + $apology));
$received = call('GET', '/apologies', $john)[1]['apologies'];
check('one apology, latest reason', count($received) === 1 && $received[0]['reason'] === 'Clinic' && $received[0]['status'] === 'pending', $received);
$answer = "/apologies/{$received[0]['id']}/answer";
check('absent until accepted', $record($charlie)[1]['missed'] === 1 && $record($charlie)[1]['low'] === true);
status('students cannot answer', 403, call('POST', $answer, $charlie, ['accepted' => true]));
status('other lecturers cannot answer', 404, call('POST', $answer, $jane, ['accepted' => true]));
status('answer must be yes or no', 422, call('POST', $answer, $john, ['accepted' => 'false']));
status('accept', 200, call('POST', $answer, $john, ['accepted' => true]));
$excused = $record($charlie)[1];
check('excused, not absent', $excused['excused'] === 1 && $excused['missed'] === 0 && $excused['percentage'] === null && $excused['low'] === false, $excused);
check('student sees the answer', call('GET', '/apologies', $charlie)[1]['apologies'][0]['status'] === 'accepted');
status('cannot rewrite an answered apology', 409, call('POST', '/apologies', $charlie, $apology));

$new = ['name' => "Test O'Student", 'studentNumber' => 'T' . time(), 'email' => 'T' . time() . '@example.com', 'courseUnitIds' => [1]];
status('bad email', 422, call('POST', '/students', $john, ['email' => 'nope'] + $new));
status("cannot enroll into another lecturer's unit", 404, call('POST', '/students', $john, ['courseUnitIds' => [2]] + $new));
$created = status('register student', 200, call('POST', '/students', $john, $new));
$temporary = $created['temporaryPassword'] ?? '';
$other = status('second lecturer enrolls the same student', 200, call('POST', '/students', $jane, ['courseUnitIds' => [2]] + $new));
check('existing password is kept', $other['temporaryPassword'] === null, $other);
status('number taken by someone else', 409, call('POST', '/students', $john, ['email' => 'other@example.com'] + $new));

$fresh = signIn($new['studentNumber'], $temporary);
$blocked = status('temporary password must be changed first', 403, call('GET', '/attendance', $fresh));
check('with a code the app can act on', $blocked['code'] === 'PASSWORD_CHANGE_REQUIRED');
status('wrong current password', 422, call('POST', '/auth/password', $fresh, ['currentPassword' => 'x', 'newPassword' => 'longenough1']));
status('short new password', 422, call('POST', '/auth/password', $fresh, ['currentPassword' => $temporary, 'newPassword' => 'short']));
status('change password', 200, call('POST', '/auth/password', $fresh, ['currentPassword' => $temporary, 'newPassword' => 'longenough1']));
check('on both class lists', count(call('GET', '/attendance', $fresh)[1]['courseUnits'] ?? []) === 2);
status("cannot reset a stranger's password", 404, call('POST', '/students/12/reset-password', $john));
status('reset password', 200, call('POST', "/students/{$created['student']['id']}/reset-password", $john));
status('reset signs the student out', 401, call('GET', '/me', $fresh));

// Class lists
$n = 'I' . time();
$import = status('import', 200, call('POST', '/course-units/1/students/import', $john, ['students' => [
    ['name' => 'Aïsha Nakato', 'studentNumber' => "{$n}1", 'email' => "{$n}1@example.com"],
    ['name' => 'Bob Johnson', 'studentNumber' => '2101000264', 'email' => 'bob@example.com'],
    ['name' => 'No Email', 'studentNumber' => "{$n}2", 'email' => ''],
    ['name' => 'Clash', 'studentNumber' => '2101000264', 'email' => "{$n}3@example.com"],
    'nonsense',
]]))['results'];
check('new, existing and bad rows', $import[0]['temporaryPassword'] !== null && $import[1]['student']['id'] === 3 && $import[1]['temporaryPassword'] === null
    && $import[2]['error'] !== null && $import[3]['error'] !== null && $import[4]['error'] !== null, $import);
status('import is limited', 422, call('POST', '/course-units/1/students/import', $john, ['students' => array_fill(0, 51, [])]));
status("import into another lecturer's unit", 404, call('POST', '/course-units/2/students/import', $john, ['students' => [[]]]));
$numbers = fn() => array_column(call('GET', '/course-units/1/students', $john)[1]['students'], 'id');
check('imported students are listed', in_array(3, $numbers(), true));
status('other lecturers cannot remove students', 404, call('POST', '/course-units/1/students/3/remove', $jane, []));
status('remove student', 200, call('POST', '/course-units/1/students/3/remove', $john, []));
check('off the list', !in_array(3, $numbers(), true));
status('remove Grace', 200, call('POST', '/course-units/1/students/1/remove', $john, []));
check('old semester keeps her', isset($record($grace, $old)[1]) && !isset($record($grace)[1]));
status('add Grace back', 200, call('POST', '/students', $john, ['name' => 'x', 'studentNumber' => '2101000262', 'email' => 'grace@example.com', 'courseUnitIds' => [1]]));
check('her attendance is back', $record($grace)[1]['attended'] === 1);

// Administrators
foreach ([$john, $grace] as $token) {
    status('admin only', 403, call('GET', '/admin', $token));
    status('admin only: add', 403, call('POST', '/admin/lecturers', $token, ['name' => 'x', 'email' => 'x@example.com']));
    status('admin only: semester', 403, call('POST', '/admin/semesters', $token, ['name' => 'x', 'startsOn' => '2030-01-01', 'endsOn' => '2030-02-01']));
}
$overview = status('admin overview', 200, call('GET', '/admin', $admin));
check('no hashes', !str_contains(json_encode($overview), '$2y$'));
$lecturer = ['name' => 'New Lecturer', 'email' => "{$n}@staff.example.com"];
$password = status('add lecturer', 200, call('POST', '/admin/lecturers', $admin, $lecturer))['temporaryPassword'];
status('same lecturer twice', 409, call('POST', '/admin/lecturers', $admin, $lecturer));
check('they can sign in', signIn($lecturer['email'], $password) !== '');
$lecturerId = array_column(call('GET', '/admin', $admin)[1]['lecturers'], 'id', 'email')[strtolower($lecturer['email'])];
status('reset lecturer', 200, call('POST', "/admin/lecturers/$lecturerId/reset-password", $admin, []));
status('add course unit', 200, call('POST', '/admin/course-units', $admin, ['name' => "Unit $n", 'lecturerId' => $lecturerId]));
$unitId = array_column(call('GET', '/admin', $admin)[1]['courseUnits'], 'id', 'name')["Unit $n"];
status('give it to John', 200, call('POST', "/admin/course-units/$unitId", $admin, ['name' => "Unit $n", 'lecturerId' => 1]));
check('John has it', in_array($unitId, array_column(call('GET', '/course-units', $john)[1]['courseUnits'], 'id'), true));
$semester = ['name' => "S $n", 'startsOn' => '2030-01-10', 'endsOn' => '2030-05-10'];
status('add semester', 200, call('POST', '/admin/semesters', $admin, $semester));
status('overlapping semester', 409, call('POST', '/admin/semesters', $admin, ['name' => 'Other', 'startsOn' => '2030-05-10'] + ['endsOn' => '2030-06-01']));
status('backwards semester', 422, call('POST', '/admin/semesters', $admin, ['name' => 'Other', 'startsOn' => '2031-05-10', 'endsOn' => '2031-01-01']));
status('unknown semester', 404, call('POST', '/admin/semesters/999', $admin, ['name' => 'Q', 'startsOn' => '2032-01-01', 'endsOn' => '2032-02-01']));

// Password reset by email. Give the path of a file that receives the emails to test all of it.
if (isset($argv[2])) {
    status('unknown account gets the same answer', 200, call('POST', '/auth/forgot', null, ['username' => 'nobody']));
    status('ask for a code', 200, call('POST', '/auth/forgot', null, ['username' => '2101000265']));
    sleep(2);
    $mail = file_get_contents($argv[2]);
    $text = base64_decode(substr($mail, strpos($mail, "\r\n\r\n")));
    check('one email, to the student', substr_count($mail, 'Subject:') === 1 && str_contains($mail, 'To: <charlie@example.com>'), $mail);
    preg_match('/code is: (\w{8})/', $text, $match);
    $reset = ['username' => '2101000265', 'code' => $match[1] ?? '', 'newPassword' => 'emailed-pass-1'];
    status('wrong code', 422, call('POST', '/auth/reset', null, ['code' => 'AAAAAAAA'] + $reset));
    status("code does not work for someone else", 422, call('POST', '/auth/reset', null, ['username' => '2101000264'] + $reset));
    status('weak password keeps the code', 422, call('POST', '/auth/reset', null, ['newPassword' => 'x'] + $reset));
    status('reset', 200, call('POST', '/auth/reset', null, $reset));
    status('code works once', 422, call('POST', '/auth/reset', null, $reset));
    status('old sessions are signed out', 401, call('GET', '/me', $charlie));
    check('new password works', signIn('2101000265', 'emailed-pass-1') !== '');
} else {
    status('reset by email is off without a mail server', 503, call('POST', '/auth/forgot', null, ['username' => 'x']));
}

status('sign out', 200, call('POST', '/auth/logout', $bob));
status('token is dead after sign-out', 401, call('GET', '/me', $bob));

for ($i = 0; $i < 5; $i++) {
    call('POST', '/auth/login', null, ['username' => 'emma.lewis@example.com', 'password' => 'wrong']);
}
status('locked after 5 failures, even with the right password', 429, call('POST', '/auth/login', null, ['username' => 'emma.lewis@example.com', 'password' => 'password8']));

echo $failed ? "\n$failed failed\n" : "\nAll passed\n";
exit($failed ? 1 : 0);
