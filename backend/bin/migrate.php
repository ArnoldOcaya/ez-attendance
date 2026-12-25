<?php
declare(strict_types=1);

// Usage: php bin/migrate.php [--seed]
// Applies new files from database/migrations. --seed also loads the demo data.

PHP_SAPI === 'cli' || exit;
require __DIR__ . '/../src/bootstrap.php';

query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
$applied = query('SELECT name FROM schema_migrations')->fetchAll(PDO::FETCH_COLUMN);

foreach (glob(__DIR__ . '/../database/migrations/*.sql') as $file) {
    $name = basename($file);
    if (in_array($name, $applied, true)) {
        continue;
    }
    transaction(function () use ($file, $name) {
        db()->exec(file_get_contents($file));
        query('INSERT INTO schema_migrations (name) VALUES (?)', [$name]);
    });
    echo "Applied $name\n";
}

if (in_array('--seed', $argv, true)) {
    if (env('APP_ENV', 'production') !== 'development') {
        exit("Refusing to load demo data: APP_ENV is not \"development\".\n");
    }
    if (row('SELECT 1 FROM lecturers LIMIT 1')) {
        exit("Refusing to load demo data: the database is not empty.\n");
    }
    transaction(fn() => db()->exec(file_get_contents(__DIR__ . '/../database/demo.sql')));
    echo "Loaded demo data\n";
}
echo "Database is up to date\n";
