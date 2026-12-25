<?php
declare(strict_types=1);

// The QR code changes every few seconds. Each one is "EZ1.<class>.<slot>.<signature>", where the slot
// is the time divided by the period, so the server can tell when it was on screen without storing it.

function qrPeriod(): int
{
    return max(1, (int) env('QR_SECONDS', '15'));
}

function qrCode(int $classId, string $secret, int $slot): string
{
    return "EZ1.$classId.$slot." . substr(hash_hmac('sha256', "$classId.$slot", $secret), 0, 20);
}

/** Starts a class, or returns the one already open for this course unit. */
function startClass(): array
{
    $unit = ownCourseUnit(requireUser('lecturer'), idField('courseUnitId', 'Course unit'));
    $semester = currentSemester();
    return transaction(function () use ($unit, $semester) {
        query('SELECT 1 FROM course_units WHERE id = ? FOR UPDATE', [$unit['id']]); // one start at a time
        $class = row('SELECT id FROM classes WHERE course_unit_id = ? AND ends_at > now() ORDER BY id DESC LIMIT 1', [$unit['id']])
            ?? row(
                'INSERT INTO classes (course_unit_id, semester_id, qr_secret, ends_at)
                 VALUES (?, ?, ?, now() + make_interval(mins => ?)) RETURNING id',
                [$unit['id'], $semester['id'], bin2hex(random_bytes(32)), (int) env('CLASS_OPEN_MINUTES', '120')]
            );
        return ['class' => $class + ['courseUnit' => $unit]];
    });
}

function ownClass(int $classId): array
{
    return row(
        'SELECT k.*, k.ends_at > now() AS open, c.name AS course_unit
         FROM classes k JOIN course_units c ON c.id = k.course_unit_id
         WHERE k.id = ? AND c.lecturer_id = ?',
        [$classId, requireUser('lecturer')['id']]
    ) ?? throw new ApiError(404, 'Class not found.');
}

/** The next five minutes of codes, so the lecturer's screen survives a short loss of connection. */
function classQrCodes(int $classId): array
{
    $class = ownClass($classId);
    if (!$class['open']) {
        throw new ApiError(410, 'This class has ended.');
    }
    $period = qrPeriod();
    $now = microtime(true);
    $slot = intdiv((int) $now, $period);
    $codes = array_map(fn($i) => qrCode($classId, $class['qr_secret'], $slot + $i), range(0, intdiv(300, $period)));
    return ['codes' => $codes, 'period' => $period, 'elapsed' => $now - $slot * $period];
}

function endClass(int $classId): array
{
    query('UPDATE classes SET ends_at = now() WHERE id = ? AND ends_at > now()', [ownClass($classId)['id']]);
    return [];
}

function listClasses(int $courseUnitId): array
{
    ownCourseUnit(requireUser('lecturer'), $courseUnitId);
    return ['classes' => query(
        "SELECT k.id, to_char(k.starts_at, 'Dy DD Mon YYYY, HH24:MI') AS \"startsAt\", k.ends_at > now() AS open,
                (SELECT count(*) FROM attendance a JOIN enrollments e ON e.student_id = a.student_id
                     AND e.course_unit_id = k.course_unit_id AND e.semester_id = k.semester_id
                 WHERE a.class_id = k.id) AS present,
                (SELECT count(*) FROM enrollments e WHERE e.course_unit_id = k.course_unit_id AND e.semester_id = k.semester_id) AS enrolled,
                (SELECT count(*) FROM late_scans l WHERE l.class_id = k.id AND NOT l.rejected) AS \"lateScans\"
         FROM classes k WHERE k.course_unit_id = ? AND k.semester_id = ? ORDER BY k.starts_at DESC",
        [$courseUnitId, requestedSemesterId()]
    )->fetchAll()];
}

/** Everyone on the class list, with how they were marked present, or their late scan. */
function classRoll(int $classId): array
{
    $class = ownClass($classId);
    return ['students' => query(
        "SELECT s.id, s.name, s.student_number AS \"studentNumber\", a.method,
                a.class_id IS NULL AND p.id IS NOT NULL AS excused,
                to_char(l.scanned_at, 'HH24:MI') AS \"scannedAt\",
                to_char(l.submitted_at, 'DD Mon HH24:MI') AS \"submittedAt\"
         FROM enrollments e
         JOIN students s ON s.id = e.student_id
         LEFT JOIN attendance a ON a.student_id = s.id AND a.class_id = :class
         LEFT JOIN late_scans l ON l.student_id = s.id AND l.class_id = :class AND NOT l.rejected
         LEFT JOIN apologies p ON p.student_id = s.id AND p.course_unit_id = e.course_unit_id
              AND p.status = 'accepted' AND p.absent_on = CAST(CAST(:starts AS timestamptz) AS date)
         WHERE e.course_unit_id = :unit AND e.semester_id = :semester ORDER BY s.name, s.id",
        ['class' => $class['id'], 'starts' => $class['starts_at'], 'unit' => $class['course_unit_id'], 'semester' => $class['semester_id']]
    )->fetchAll()];
}

/** Marks students present. Doing this for a late scan accepts it. */
function markPresent(int $classId): array
{
    $class = ownClass($classId);
    $studentIds = idListField('studentIds', 'student');
    return transaction(function () use ($class, $studentIds) {
        $marked = 0;
        foreach ($studentIds as $studentId) {
            $marked += query(
                "INSERT INTO attendance (class_id, student_id, method)
                 SELECT k.id, e.student_id, CASE WHEN l.class_id IS NULL THEN 'manual' ELSE 'offline' END
                 FROM classes k
                 JOIN enrollments e ON e.course_unit_id = k.course_unit_id AND e.semester_id = k.semester_id
                 LEFT JOIN late_scans l ON l.class_id = k.id AND l.student_id = e.student_id AND NOT l.rejected
                 WHERE k.id = ? AND e.student_id = ?
                 ON CONFLICT DO NOTHING",
                [$class['id'], $studentId]
            )->rowCount();
            query('DELETE FROM late_scans WHERE class_id = ? AND student_id = ?', [$class['id'], $studentId]);
        }
        return ['marked' => $marked];
    });
}

function removeMark(int $classId, int $studentId): array
{
    query('DELETE FROM attendance WHERE class_id = ? AND student_id = ?', [ownClass($classId)['id'], $studentId]);
    return [];
}

function rejectLateScan(int $classId, int $studentId): array
{
    query('UPDATE late_scans SET rejected = true WHERE class_id = ? AND student_id = ?', [ownClass($classId)['id'], $studentId]);
    return [];
}

/**
 * A code counts while it is on screen, or for one period after, to allow for slow phones.
 * With "offline" set, an older code is kept as a late scan for the lecturer to accept or reject:
 * nothing can prove it was not a photo sent by someone else.
 */
function scanAttendance(): array
{
    $student = requireUser('student');
    $code = textField('code', 'Code', 100);
    $offline = (body()['offline'] ?? false) === true;
    $invalid = new ApiError(404, 'That QR code is not an EZ-Attendance class.');

    if (!preg_match('/^EZ1\.(\d{1,10})\.(\d{1,12})\.[0-9a-f]{20}$/D', $code, $part) || !validId($part[1])) {
        throw $invalid;
    }
    $slot = (int) $part[2];
    $class = row(
        'SELECT k.id, k.qr_secret, c.name, k.ends_at > now() AS open, e.student_id IS NOT NULL AS enrolled,
                a.class_id IS NOT NULL AS marked, extract(epoch FROM k.starts_at) AS starts, extract(epoch FROM k.ends_at) AS ends
         FROM classes k
         JOIN course_units c ON c.id = k.course_unit_id
         LEFT JOIN enrollments e ON e.course_unit_id = c.id AND e.semester_id = k.semester_id AND e.student_id = :student
         LEFT JOIN attendance a ON a.class_id = k.id AND a.student_id = :student
         WHERE k.id = :class',
        ['student' => $student['id'], 'class' => $part[1]]
    );
    if (!$class || !hash_equals(qrCode($class['id'], $class['qr_secret'], $slot), $code)) {
        throw $invalid;
    }
    if (!$class['enrolled']) {
        throw new ApiError(403, "You are not on the class list for {$class['name']}.");
    }
    $result = ['courseUnit' => $class['name'], 'alreadyMarked' => $class['marked'], 'needsApproval' => false];
    if ($class['marked']) {
        return $result;
    }

    $period = qrPeriod();
    $age = intdiv(time(), $period) - $slot;
    if ($class['open'] && ($age === 0 || $age === 1)) {
        query("INSERT INTO attendance (class_id, student_id, method) VALUES (?, ?, 'qr') ON CONFLICT DO NOTHING", [$class['id'], $student['id']]);
        query('DELETE FROM late_scans WHERE class_id = ? AND student_id = ?', [$class['id'], $student['id']]);
        return $result;
    }

    $shownAt = $slot * $period;
    $shownDuringClass = $age > 0 && $shownAt + $period > $class['starts'] && $shownAt < $class['ends'];
    if ($offline && $shownDuringClass && $shownAt > time() - 7 * 86400) {
        query(
            'INSERT INTO late_scans (class_id, student_id, scanned_at) VALUES (?, ?, to_timestamp(?)) ON CONFLICT DO NOTHING',
            [$class['id'], $student['id'], $shownAt]
        );
        return ['needsApproval' => true] + $result;
    }
    throw new ApiError(410, $class['open'] ? 'That code has expired. Scan the one on screen now.' : 'This class has ended.');
}
