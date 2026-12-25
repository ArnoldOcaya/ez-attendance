<?php
declare(strict_types=1);

// Shared by the API and the command-line scripts.

function env(string $key, string $default = ''): string
{
    static $file = null;
    if ($file === null) {
        $path = __DIR__ . '/../.env';
        $file = [];
        foreach (is_file($path) ? file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : [] as $line) {
            if ($line[0] !== '#' && str_contains($line, '=')) {
                [$name, $value] = explode('=', $line, 2);
                $file[trim($name)] = trim(trim($value), '"');
            }
        }
    }
    $value = getenv($key);
    return $value !== false ? $value : ($file[$key] ?? $default);
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf(
            'pgsql:host=%s;port=%s;dbname=%s;sslmode=%s',
            env('DB_HOST', '127.0.0.1'),
            env('DB_PORT', '5432'),
            env('DB_NAME', 'ez_attendance'),
            env('DB_SSLMODE', 'prefer')
        );
        // Neon needs its endpoint named for older PostgreSQL client libraries, such as the one in XAMPP.
        if (preg_match('/^(ep-[a-z0-9-]+?)(-pooler)?\..*\.neon\.tech$/', env('DB_HOST'), $match)) {
            $dsn .= ";options=endpoint={$match[1]}";
        }
        $pdo = new PDO($dsn, env('DB_USER'), env('DB_PASSWORD'), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->prepare("SELECT set_config('TimeZone', ?, false)")->execute([env('APP_TIMEZONE', 'Africa/Kampala')]);
    }
    return $pdo;
}

function query(string $sql, array $params = []): PDOStatement
{
    $statement = db()->prepare($sql);
    $statement->execute($params);
    return $statement;
}

/** Returns the first row, or null when there is none. */
function row(string $sql, array $params = []): ?array
{
    return query($sql, $params)->fetch() ?: null;
}

function transaction(callable $work): mixed
{
    db()->beginTransaction();
    try {
        $result = $work();
        db()->commit();
        return $result;
    } catch (Throwable $e) {
        db()->rollBack();
        throw $e;
    }
}

function randomCode(int $length): string
{
    // No 0/O or 1/l/I, so codes can be read aloud and typed.
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    $code = '';
    for ($i = 0; $i < $length; $i++) {
        $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    }
    return $code;
}
