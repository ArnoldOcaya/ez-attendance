<?php
declare(strict_types=1);

/** Course units belong to one lecturer; anyone else gets "not found". */
function ownCourseUnit(array $lecturer, int $courseUnitId): array
{
    return row('SELECT id, name FROM course_units WHERE id = ? AND lecturer_id = ?', [$courseUnitId, $lecturer['id']])
        ?? throw new ApiError(404, 'Course unit not found.');
}

function listStudents(int $courseUnitId): array
{
    ownCourseUnit(requireUser('lecturer'), $courseUnitId);
    return ['students' => query(
        'SELECT s.id, s.name, s.student_number AS "studentNumber"
         FROM enrollments e JOIN students s ON s.id = e.student_id
         WHERE e.course_unit_id = ? AND e.semester_id = ? ORDER BY s.name, s.id',
        [$courseUnitId, currentSemester()['id']]
    )->fetchAll()];
}

/**
 * Creates the student if needed and adds them to class lists for the current semester.
 * The temporary password is null when they already had an account.
 */
function enrollStudent(mixed $name, mixed $number, mixed $email, array $courseUnitIds, int $semesterId): array
{
    $name = cleanText($name, 'Full name');
    $number = cleanText($number, 'Student number', 50);
    $email = cleanEmail($email);

    return transaction(function () use ($name, $number, $email, $courseUnitIds, $semesterId) {
        $temporaryPassword = null;
        $student = row(
            'SELECT id, name, lower(student_number) = lower(:number) AND lower(email) = :email AS same
             FROM students WHERE lower(student_number) = lower(:number) OR lower(email) = :email ORDER BY same LIMIT 1',
            ['number' => $number, 'email' => $email]
        );
        if (!$student) {
            $temporaryPassword = randomCode(10);
            $student = row(
                'INSERT INTO students (name, student_number, email, password_hash, must_change_password)
                 VALUES (?, ?, ?, ?, true) ON CONFLICT DO NOTHING RETURNING id, name, true AS same',
                [$name, $number, $email, hashPassword($temporaryPassword)]
            );
        }
        // Already registered, e.g. by another lecturer: only add them if both details match.
        if (!$student || !$student['same']) {
            throw new ApiError(409, 'That student number or email already belongs to another student.');
        }
        foreach ($courseUnitIds as $id) {
            query(
                'INSERT INTO enrollments (student_id, course_unit_id, semester_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
                [$student['id'], $id, $semesterId]
            );
        }
        return [
            'student' => ['id' => $student['id'], 'name' => $student['name'], 'studentNumber' => $number],
            'temporaryPassword' => $temporaryPassword,
        ];
    });
}

function registerStudent(): array
{
    $lecturer = requireUser('lecturer');
    $courseUnitIds = idListField('courseUnitIds', 'course unit');
    foreach ($courseUnitIds as $id) {
        ownCourseUnit($lecturer, $id);
    }
    $in = body();
    return enrollStudent($in['name'] ?? null, $in['studentNumber'] ?? null, $in['email'] ?? null, $courseUnitIds, currentSemester()['id']);
}

/** Adds up to 50 students at a time (hashing passwords is slow). One bad row does not stop the others. */
function importStudents(int $courseUnitId): array
{
    ownCourseUnit(requireUser('lecturer'), $courseUnitId);
    $semesterId = currentSemester()['id'];
    $rows = body()['students'] ?? null;
    if (!is_array($rows) || !array_is_list($rows) || $rows === [] || count($rows) > 50) {
        throw new ApiError(422, 'Send between 1 and 50 students at a time.');
    }
    return ['results' => array_map(function ($row) use ($courseUnitId, $semesterId) {
        try {
            $row = is_array($row) ? $row : [];
            return enrollStudent($row['name'] ?? null, $row['studentNumber'] ?? null, $row['email'] ?? null, [$courseUnitId], $semesterId)
                + ['error' => null];
        } catch (ApiError $e) {
            return ['student' => null, 'temporaryPassword' => null, 'error' => $e->getMessage()];
        }
    }, $rows)];
}

/** Takes the student off this semester's class list. Adding them back restores their attendance. */
function removeStudent(int $courseUnitId, int $studentId): array
{
    ownCourseUnit(requireUser('lecturer'), $courseUnitId);
    query(
        'DELETE FROM enrollments WHERE course_unit_id = ? AND student_id = ? AND semester_id = ?',
        [$courseUnitId, $studentId, currentSemester()['id']]
    );
    return [];
}

function resetStudentPassword(int $studentId): array
{
    row(
        'SELECT 1 FROM enrollments e JOIN course_units c ON c.id = e.course_unit_id
         WHERE e.student_id = ? AND e.semester_id = ? AND c.lecturer_id = ? LIMIT 1',
        [$studentId, currentSemester()['id'], requireUser('lecturer')['id']]
    ) ?? throw new ApiError(404, 'Student not found.');
    return ['temporaryPassword' => setTemporaryPassword('student', $studentId)];
}
