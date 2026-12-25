<?php
declare(strict_types=1);

const MIN_PASSWORD_LENGTH = 8;

function hashPassword(string $password): string
{
    return password_hash($password, PASSWORD_BCRYPT);
}

function publicUser(string $role, array $user): array
{
    return [
        'id' => $user['id'],
        'role' => $role,
        'name' => $user['name'],
        'email' => $user['email'],
        'studentNumber' => $user['student_number'] ?? null,
        'isAdmin' => $user['is_admin'] ?? false,
        'mustChangePassword' => $user['must_change_password'],
    ];
}

/** @return array{string, ?array} the role and the account, or null when there is none */
function findAccount(string $username): array
{
    $student = row('SELECT * FROM students WHERE lower(student_number) = ?', [$username]);
    return $student
        ? ['student', $student]
        : ['lecturer', row('SELECT * FROM lecturers WHERE lower(email) = ?', [$username])];
}

/** Slows down guessing of passwords and reset codes. */
function checkFailures(string $username): void
{
    $failures = row(
        "SELECT count(*) FILTER (WHERE username = :u AND ip = :ip) AS same_client,
                count(*) FILTER (WHERE username = :u) AS same_user,
                count(*) FILTER (WHERE ip = :ip) AS same_ip
         FROM login_failures WHERE failed_at > now() - interval '15 minutes'",
        ['u' => $username, 'ip' => clientIp()]
    );
    if ($failures['same_client'] >= 5 || $failures['same_user'] >= 20 || $failures['same_ip'] >= 100) {
        throw new ApiError(429, 'Too many failed attempts. Try again in 15 minutes.');
    }
}

function recordFailure(string $username): void
{
    query('INSERT INTO login_failures (username, ip) VALUES (?, ?)', [$username, clientIp()]);
}

function login(): array
{
    $username = mb_strtolower(textField('username', 'Username'));
    $password = textField('password', 'Password', 255, false);
    checkFailures($username);
    [$role, $user] = findAccount($username);

    // Always check a hash, so response time does not reveal which usernames exist.
    $hash = $user['password_hash'] ?? '$2y$10$bcFY1emHn1mo4fYrI2HBH.KccMvhXtKp6MSheUr2ZaFZ8NLClJeIO';
    if (!password_verify($password, $hash) || !$user) {
        recordFailure($username);
        throw new ApiError(401, 'Incorrect username or password.');
    }

    query('DELETE FROM login_failures WHERE username = ? OR failed_at < now() - interval \'1 day\'', [$username]);
    query('DELETE FROM auth_tokens WHERE expires_at < now()');

    $token = bin2hex(random_bytes(32));
    query(
        "INSERT INTO auth_tokens (token_hash, {$role}_id, expires_at) VALUES (?, ?, now() + make_interval(hours => ?))",
        [hash('sha256', $token), $user['id'], (int) env('TOKEN_TTL_HOURS', '168')]
    );
    return ['token' => $token, 'user' => publicUser($role, $user)];
}

function bearerTokenHash(): string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    return preg_match('/^Bearer ([0-9a-f]{64})$/', $header, $match) ? hash('sha256', $match[1]) : '';
}

/** Returns the signed-in user, checking the role when one is given. */
function requireUser(?string $role = null, bool $allowTemporaryPassword = false): array
{
    $token = row('SELECT student_id, lecturer_id FROM auth_tokens WHERE token_hash = ? AND expires_at > now()', [bearerTokenHash()]);
    if (!$token) {
        throw new ApiError(401, 'Please sign in again.', 'UNAUTHENTICATED');
    }
    $actualRole = $token['student_id'] ? 'student' : 'lecturer';
    $user = row("SELECT * FROM {$actualRole}s WHERE id = ?", [$token["{$actualRole}_id"]]);
    if ($user['must_change_password'] && !$allowTemporaryPassword) {
        throw new ApiError(403, 'Set a new password before continuing.', 'PASSWORD_CHANGE_REQUIRED');
    }
    if ($role !== null && $role !== $actualRole) {
        throw new ApiError(403, 'Your account cannot do that.');
    }
    return $user + ['role' => $actualRole];
}

function checkNewPassword(string $password): void
{
    if (mb_strlen($password) < MIN_PASSWORD_LENGTH) {
        throw new ApiError(422, 'The new password must be at least ' . MIN_PASSWORD_LENGTH . ' characters.');
    }
    if (strlen($password) > 72) {
        throw new ApiError(422, 'The new password is too long.'); // bcrypt ignores anything past 72 bytes
    }
}

function changePassword(): array
{
    $user = requireUser(null, true);
    $current = textField('currentPassword', 'Current password', 255, false);
    $new = textField('newPassword', 'New password', 255, false);
    if (!password_verify($current, $user['password_hash'])) {
        throw new ApiError(422, 'Your current password is incorrect.');
    }
    checkNewPassword($new);
    if ($new === $current) {
        throw new ApiError(422, 'Choose a password different from the current one.');
    }
    transaction(function () use ($user, $new) {
        query("UPDATE {$user['role']}s SET password_hash = ?, must_change_password = false WHERE id = ?", [hashPassword($new), $user['id']]);
        // Sign out every other device.
        query("DELETE FROM auth_tokens WHERE {$user['role']}_id = ? AND token_hash <> ?", [$user['id'], bearerTokenHash()]);
    });
    return ['user' => publicUser($user['role'], ['must_change_password' => false] + $user)];
}

/** Signs the person out everywhere and returns a password they must change when they next sign in. */
function setTemporaryPassword(string $role, int $id): string
{
    $password = randomCode(10);
    transaction(function () use ($role, $id, $password) {
        query("UPDATE {$role}s SET password_hash = ?, must_change_password = true WHERE id = ?", [hashPassword($password), $id]);
        query("DELETE FROM auth_tokens WHERE {$role}_id = ?", [$id]);
    });
    return $password;
}

/** Emails a reset code. The answer is the same whether or not the account exists. */
function forgotPassword(): void
{
    $username = mb_strtolower(textField('username', 'Username'));
    if (!mailConfigured()) {
        throw new ApiError(503, 'Password reset by email is not set up. Ask a lecturer or administrator to reset it.');
    }
    respondThenContinue(['success' => true]);

    [$role, $user] = findAccount($username);
    query("DELETE FROM password_resets WHERE created_at < now() - interval '1 day'");
    if (!$user || row("SELECT count(*) AS n FROM password_resets WHERE {$role}_id = ? AND created_at > now() - interval '1 hour'", [$user['id']])['n'] >= 3) {
        return;
    }
    $code = randomCode(8);
    query("INSERT INTO password_resets (code_hash, {$role}_id) VALUES (?, ?)", [resetCodeHash($role, $user['id'], $code), $user['id']]);
    try {
        sendMail($user['email'], 'Your EZ-Attendance password reset code', <<<TXT
            Hello {$user['name']},

            Your password reset code is: $code

            Type it into the app within 30 minutes. If you did not ask for this, ignore this email: your password has not changed.
            TXT);
    } catch (RuntimeException $e) {
        error_log($e->getMessage());
    }
}

function resetCodeHash(string $role, int $id, string $code): string
{
    return hash('sha256', "$role:$id:$code");
}

function resetPassword(): array
{
    $username = mb_strtolower(textField('username', 'Username'));
    $code = textField('code', 'Reset code', 20);
    $new = textField('newPassword', 'New password', 255, false);
    checkFailures($username);
    checkNewPassword($new);
    [$role, $user] = findAccount($username);

    $valid = $user && query(
        "UPDATE password_resets SET used = true WHERE code_hash = ? AND NOT used AND created_at > now() - interval '30 minutes'",
        [resetCodeHash($role, $user['id'], $code)]
    )->rowCount();
    if (!$valid) {
        recordFailure($username);
        throw new ApiError(422, 'That code is wrong or has expired.');
    }
    transaction(function () use ($role, $user, $username, $new) {
        query("UPDATE {$role}s SET password_hash = ?, must_change_password = false WHERE id = ?", [hashPassword($new), $user['id']]);
        query("DELETE FROM auth_tokens WHERE {$role}_id = ?", [$user['id']]);
        query("UPDATE password_resets SET used = true WHERE {$role}_id = ?", [$user['id']]);
        query('DELETE FROM login_failures WHERE username = ?', [$username]);
    });
    return [];
}
