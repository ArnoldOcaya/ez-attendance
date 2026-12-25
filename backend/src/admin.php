<?php
declare(strict_types=1);

// Everything here is for lecturers with is_admin set.

function requireAdmin(): array
{
    $user = requireUser('lecturer');
    return $user['is_admin'] ? $user : throw new ApiError(403, 'Only administrators can do that.');
}

function adminOverview(): array
{
    requireAdmin();
    return [
        'lecturers' => query('SELECT id, name, email, is_admin AS "isAdmin" FROM lecturers ORDER BY name, id')->fetchAll(),
        'courseUnits' => query(
            'SELECT c.id, c.name, c.lecturer_id AS "lecturerId", l.name AS "lecturerName"
             FROM course_units c JOIN lecturers l ON l.id = c.lecturer_id ORDER BY c.name, c.id'
        )->fetchAll(),
        'semesters' => query('SELECT ' . SEMESTER_COLUMNS . ' FROM semesters ORDER BY starts_on DESC')->fetchAll(),
    ];
}

function addLecturer(): array
{
    requireAdmin();
    return ['temporaryPassword' => createLecturer(body()['name'] ?? null, body()['email'] ?? null)];
}

/** Returns the new lecturer's temporary password. Also used by bin/admin.php. */
function createLecturer(mixed $name, mixed $email, bool $admin = false): string
{
    $password = randomCode(10);
    query(
        'INSERT INTO lecturers (name, email, password_hash, must_change_password, is_admin)
         VALUES (?, ?, ?, true, ?) ON CONFLICT DO NOTHING',
        [cleanText($name, 'Full name'), cleanEmail($email), hashPassword($password), $admin ? 'true' : 'false']
    )->rowCount() ?: throw new ApiError(409, 'A lecturer with that email already exists.');
    return $password;
}

function resetLecturerPassword(int $lecturerId): array
{
    $admin = requireAdmin();
    if ($lecturerId === $admin['id']) {
        throw new ApiError(422, 'Change your own password in Settings.');
    }
    row('SELECT 1 FROM lecturers WHERE id = ?', [$lecturerId]) ?? throw new ApiError(404, 'Lecturer not found.');
    return ['temporaryPassword' => setTemporaryPassword('lecturer', $lecturerId)];
}

/** Adds a course unit, or renames or reassigns an existing one. */
function saveCourseUnit(?int $courseUnitId = null): array
{
    requireAdmin();
    $name = textField('name', 'Name');
    $lecturerId = idField('lecturerId', 'Lecturer');
    row('SELECT 1 FROM lecturers WHERE id = ?', [$lecturerId]) ?? throw new ApiError(404, 'Lecturer not found.');
    if ($courseUnitId === null) {
        query('INSERT INTO course_units (name, lecturer_id) VALUES (?, ?)', [$name, $lecturerId]);
    } else {
        query('UPDATE course_units SET name = ?, lecturer_id = ? WHERE id = ?', [$name, $lecturerId, $courseUnitId])->rowCount()
            ?: throw new ApiError(404, 'Course unit not found.');
    }
    return [];
}

/** Adds a semester, or changes an existing one. */
function saveSemester(?int $semesterId = null): array
{
    requireAdmin();
    $values = [textField('name', 'Name'), dateField('startsOn', 'Start date'), dateField('endsOn', 'End date')];
    if ($values[2] < $values[1]) {
        throw new ApiError(422, 'The semester must end after it starts.');
    }
    try {
        if ($semesterId === null) {
            query('INSERT INTO semesters (name, starts_on, ends_on) VALUES (?, ?, ?)', $values);
        } else {
            query('UPDATE semesters SET name = ?, starts_on = ?, ends_on = ? WHERE id = ?', [...$values, $semesterId])->rowCount()
                ?: throw new ApiError(404, 'Semester not found.');
        }
    } catch (PDOException $e) {
        throw match ($e->getCode()) {
            '23P01' => new ApiError(409, 'Those dates overlap another semester.'),
            '23505' => new ApiError(409, 'Another semester already has that name.'),
            default => $e,
        };
    }
    return [];
}
