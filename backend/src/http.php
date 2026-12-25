<?php
declare(strict_types=1);

/** An error whose message is safe to show to the user. */
final class ApiError extends RuntimeException
{
    public function __construct(public readonly int $status, string $message, public readonly string $errorCode = '')
    {
        parent::__construct($message);
    }
}

function respond(int $status, array $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

/** Sends the answer now and keeps running, so slow work neither delays the user nor shows in the timing. */
function respondThenContinue(array $body): void
{
    ignore_user_abort(true);
    $json = json_encode($body, JSON_THROW_ON_ERROR);
    header('Content-Length: ' . strlen($json));
    header('Connection: close');
    echo $json;
    while (ob_get_level() > 0) {
        ob_end_flush();
    }
    flush();
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    }
}

function sendHeaders(): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header_remove('X-Powered-By');

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = array_filter(array_map('trim', explode(',', env('CORS_ORIGINS'))));
    header('Vary: Origin');
    if ($origin !== '' && in_array($origin, $allowed, true)) {
        header("Access-Control-Allow-Origin: $origin");
        header('Access-Control-Allow-Headers: Authorization, Content-Type');
        header('Access-Control-Allow-Methods: GET, POST');
        header('Access-Control-Max-Age: 600');
    }
}

function body(): array
{
    static $body = null;
    if ($body === null) {
        $raw = file_get_contents('php://input', false, null, 0, 131072);
        $body = $raw === '' ? [] : json_decode($raw, true);
        if (!is_array($body)) {
            throw new ApiError(400, 'The request body is not valid JSON.');
        }
    }
    return $body;
}

function textField(string $name, string $label, int $max = 255, bool $trim = true): string
{
    return cleanText(body()[$name] ?? null, $label, $max, $trim);
}

function cleanText(mixed $value, string $label, int $max = 255, bool $trim = true): string
{
    $value = is_string($value) ? ($trim ? trim($value) : $value) : '';
    if ($value === '') {
        throw new ApiError(422, "$label is required.");
    }
    if (!mb_check_encoding($value, 'UTF-8') || str_contains($value, "\0")) {
        throw new ApiError(422, "$label contains invalid characters.");
    }
    if (mb_strlen($value) > $max) {
        throw new ApiError(422, "$label must be at most $max characters.");
    }
    return $value;
}

function cleanEmail(mixed $value): string
{
    $email = mb_strtolower(cleanText($value, 'Email'));
    return filter_var($email, FILTER_VALIDATE_EMAIL) ?: throw new ApiError(422, 'Enter a valid email address.');
}

/** A real calendar date, as YYYY-MM-DD. */
function dateField(string $name, string $label): string
{
    $value = textField($name, $label, 10);
    $valid = preg_match('/^(2\d{3})-(\d\d)-(\d\d)$/D', $value, $part) && checkdate((int) $part[2], (int) $part[3], (int) $part[1]);
    return $valid ? $value : throw new ApiError(422, "$label must be a date like 2026-08-31.");
}

function idField(string $name, string $label): int
{
    return validId(body()[$name] ?? null) ?? throw new ApiError(422, "$label is required.");
}

/** @return int[] */
function idListField(string $name, string $label): array
{
    $values = body()[$name] ?? null;
    if (!is_array($values) || $values === [] || count($values) > 1000) {
        throw new ApiError(422, "Select at least one $label.");
    }
    $ids = array_map(fn($value) => validId($value) ?? throw new ApiError(422, "Invalid $label."), $values);
    return array_values(array_unique($ids));
}

function validId(mixed $value): ?int
{
    $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 2147483647]]);
    return is_bool($value) || $id === false ? null : $id;
}

function clientIp(): string
{
    if (env('TRUST_PROXY') === '1' && !empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        // The last entry is the one our own proxy added; earlier ones can be forged.
        $hops = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']);
        return substr(trim(end($hops)), 0, 64);
    }
    return $_SERVER['REMOTE_ADDR'] ?? '';
}
