<?php
declare(strict_types=1);

// For setting up the first administrator and recovering access. Everything else is in the app.

PHP_SAPI === 'cli' || exit;
foreach (['bootstrap', 'http', 'auth', 'admin'] as $file) {
    require __DIR__ . "/../src/$file.php";
}

[, $command, $a, $b] = $argv + ['', '', '', ''];
$lecturerId = fn(string $email) => row('SELECT id FROM lecturers WHERE lower(email) = lower(?)', [$email])['id']
    ?? throw new ApiError(404, "No lecturer with the email $email");

try {
    if ($command === 'add-admin' && $b !== '') {
        echo 'Added. Temporary password: ' . createLecturer($a, $b, true) . "\n";
    } elseif ($command === 'make-admin' && $a !== '') {
        query('UPDATE lecturers SET is_admin = true WHERE id = ?', [$lecturerId($a)]);
        echo "$a is now an administrator\n";
    } elseif ($command === 'reset-password' && $a !== '') {
        echo 'Temporary password: ' . setTemporaryPassword('lecturer', $lecturerId($a)) . "\n";
    } else {
        echo <<<TXT
        php bin/admin.php add-admin "Full Name" email@example.com
        php bin/admin.php make-admin lecturer@example.com
        php bin/admin.php reset-password lecturer@example.com

        TXT;
        exit(1);
    }
} catch (ApiError $e) {
    echo $e->getMessage() . "\n";
    exit(1);
}
