<?php
declare(strict_types=1);

ini_set('display_errors', '0');
ini_set('log_errors', '1');

foreach (['bootstrap', 'http', 'mail', 'auth', 'semester', 'students', 'classes', 'reports', 'apologies', 'admin'] as $file) {
    require __DIR__ . "/../src/$file.php";
}

$routes = [
    'GET /health' => function () {
        query('SELECT 1');
        return [];
    },
    'POST /auth/login' => login(...),
    'POST /auth/logout' => function () {
        query('DELETE FROM auth_tokens WHERE token_hash = ?', [bearerTokenHash()]);
        return [];
    },
    'POST /auth/password' => changePassword(...),
    'POST /auth/forgot' => function () {
        forgotPassword();
        exit;
    },
    'POST /auth/reset' => resetPassword(...),
    'GET /me' => function () {
        $user = requireUser(null, true);
        return ['user' => publicUser($user['role'], $user)];
    },
    'GET /semesters' => listSemesters(...),
    'GET /course-units' => function () {
        $user = requireUser();
        return ['courseUnits' => ($user['role'] === 'lecturer'
            ? query('SELECT id, name FROM course_units WHERE lecturer_id = ? ORDER BY name, id', [$user['id']])
            : query(
                'SELECT c.id, c.name FROM enrollments e
                 JOIN course_units c ON c.id = e.course_unit_id
                 JOIN semesters t ON t.id = e.semester_id
                 WHERE e.student_id = ? AND current_date BETWEEN t.starts_on AND t.ends_on ORDER BY c.name, c.id',
                [$user['id']]
            ))->fetchAll()];
    },
    'GET /apologies' => listApologies(...),

    // Lecturers
    'GET /course-units/{id}/students' => listStudents(...),
    'POST /course-units/{id}/students/import' => importStudents(...),
    'POST /course-units/{id}/students/{id}/remove' => removeStudent(...),
    'GET /course-units/{id}/attendance' => courseUnitAttendance(...),
    'GET /course-units/{id}/classes' => listClasses(...),
    'POST /students' => registerStudent(...),
    'POST /students/{id}/reset-password' => resetStudentPassword(...),
    'POST /classes' => startClass(...),
    'GET /classes/{id}/qr' => classQrCodes(...),
    'POST /classes/{id}/end' => endClass(...),
    'GET /classes/{id}/roll' => classRoll(...),
    'POST /classes/{id}/attendance' => markPresent(...),
    'POST /classes/{id}/attendance/{id}/remove' => removeMark(...),
    'POST /classes/{id}/late-scans/{id}/reject' => rejectLateScan(...),
    'GET /reports/monthly' => monthlyReport(...),
    'POST /apologies/{id}/answer' => answerApology(...),

    // Administrators
    'GET /admin' => adminOverview(...),
    'POST /admin/lecturers' => addLecturer(...),
    'POST /admin/lecturers/{id}/reset-password' => resetLecturerPassword(...),
    'POST /admin/course-units' => saveCourseUnit(...),
    'POST /admin/course-units/{id}' => saveCourseUnit(...),
    'POST /admin/semesters' => saveSemester(...),
    'POST /admin/semesters/{id}' => saveSemester(...),

    // Students
    'GET /attendance' => myAttendance(...),
    'POST /attendance/scan' => scanAttendance(...),
    'POST /apologies' => sendApology(...),
];

try {
    sendHeaders();
    $method = $_SERVER['REQUEST_METHOD'];
    if ($method === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    // Works both at a domain root and in a subfolder such as /ez-attendance/backend/public.
    $path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');
    $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/');
    if ($base !== '' && str_starts_with($path, "$base/")) {
        $path = substr($path, strlen($base));
    }

    foreach ($routes as $route => $handler) {
        $pattern = '#^' . str_replace('{id}', '(\d{1,10})', $route) . '$#D';
        if (preg_match($pattern, "$method $path", $match)) {
            $ids = array_map(
                fn($value) => validId($value) ?? throw new ApiError(404, 'Not found.'),
                array_slice($match, 1)
            );
            respond(200, ['success' => true] + $handler(...$ids));
        }
    }
    throw new ApiError(404, 'Not found.');
} catch (ApiError $e) {
    respond($e->status, ['success' => false, 'message' => $e->getMessage(), 'code' => $e->errorCode]);
} catch (Throwable $e) {
    error_log((string) $e);
    respond(500, ['success' => false, 'message' => 'Something went wrong. Please try again.', 'code' => '']);
}
