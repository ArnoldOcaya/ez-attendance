<?php
declare(strict_types=1);

function mailConfigured(): bool
{
    return env('SMTP_URL') !== '' && env('MAIL_FROM') !== '';
}

/** Sends a plain-text email over SMTP, using PHP's curl extension. */
function sendMail(string $to, string $subject, string $text): void
{
    $from = env('MAIL_FROM');
    $message = implode("\r\n", [
        "From: EZ-Attendance <$from>",
        "To: <$to>",
        "Subject: $subject",
        'Date: ' . date(DATE_RFC2822),
        'Message-ID: <' . bin2hex(random_bytes(16)) . strrchr($from, '@') . '>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=utf-8',
        'Content-Transfer-Encoding: base64',
        '',
        chunk_split(base64_encode($text)),
    ]);
    $stream = fopen('php://temp', 'r+');
    fwrite($stream, $message);
    rewind($stream);

    $url = env('SMTP_URL');
    $local = in_array(parse_url($url, PHP_URL_HOST), ['localhost', '127.0.0.1'], true);
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_MAIL_FROM => "<$from>",
        CURLOPT_MAIL_RCPT => ["<$to>"],
        CURLOPT_UPLOAD => true,
        CURLOPT_INFILE => $stream,
        CURLOPT_USE_SSL => $local ? CURLUSESSL_TRY : CURLUSESSL_ALL, // never send the password unencrypted
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 20,
    ] + (env('SMTP_USER') === '' ? [] : [
        CURLOPT_USERNAME => env('SMTP_USER'),
        CURLOPT_PASSWORD => env('SMTP_PASSWORD'),
    ]));
    if (curl_exec($curl) === false) {
        throw new RuntimeException('Could not send email: ' . curl_error($curl));
    }
}
