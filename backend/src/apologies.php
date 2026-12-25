<?php
declare(strict_types=1);

const APOLOGY_COLUMNS = "p.id, p.reason, p.status, to_char(p.absent_on, 'Dy DD Mon YYYY') AS \"absentOn\", c.name AS \"courseUnit\"";

function listApologies(): array
{
    $user = requireUser();
    if ($user['role'] === 'student') {
        return ['apologies' => query(
            'SELECT ' . APOLOGY_COLUMNS . ' FROM apologies p JOIN course_units c ON c.id = p.course_unit_id
             WHERE p.student_id = ? ORDER BY p.absent_on DESC, p.id DESC LIMIT 100',
            [$user['id']]
        )->fetchAll()];
    }
    return ['apologies' => query(
        'SELECT ' . APOLOGY_COLUMNS . ', s.name AS "studentName", s.student_number AS "studentNumber"
         FROM apologies p
         JOIN students s ON s.id = p.student_id
         JOIN course_units c ON c.id = p.course_unit_id
         WHERE c.lecturer_id = ? ORDER BY p.status = \'pending\' DESC, p.absent_on DESC, p.id DESC LIMIT 200',
        [$user['id']]
    )->fetchAll()];
}

function sendApology(): array
{
    $student = requireUser('student');
    $courseUnitId = idField('courseUnitId', 'Course unit');
    $absentOn = dateField('absentOn', 'Class date');
    $reason = textField('reason', 'Reason', 1000);
    $semester = currentSemester();
    if ($absentOn < $semester['starts_on'] || $absentOn > $semester['ends_on']) {
        throw new ApiError(422, 'The class date must be in the current semester.');
    }
    row(
        'SELECT 1 FROM enrollments WHERE student_id = ? AND course_unit_id = ? AND semester_id = ?',
        [$student['id'], $courseUnitId, $semester['id']]
    ) ?? throw new ApiError(404, 'Course unit not found.');

    // Sending again for the same day replaces the reason until the lecturer has decided.
    query(
        "INSERT INTO apologies (student_id, course_unit_id, absent_on, reason) VALUES (?, ?, ?, ?)
         ON CONFLICT (student_id, course_unit_id, absent_on) DO UPDATE SET reason = excluded.reason
         WHERE apologies.status = 'pending'",
        [$student['id'], $courseUnitId, $absentOn, $reason]
    )->rowCount() ?: throw new ApiError(409, 'Your lecturer has already answered an apology for that day.');
    return [];
}

/** Lecturers can change their mind, so this works on answered apologies too. */
function answerApology(int $apologyId): array
{
    $lecturer = requireUser('lecturer');
    $accepted = body()['accepted'] ?? null;
    if (!is_bool($accepted)) {
        throw new ApiError(422, 'Choose accept or reject.');
    }
    query(
        'UPDATE apologies p SET status = ? FROM course_units c
         WHERE p.id = ? AND c.id = p.course_unit_id AND c.lecturer_id = ?',
        [$accepted ? 'accepted' : 'rejected', $apologyId, $lecturer['id']]
    )->rowCount() ?: throw new ApiError(404, 'Apology not found.');
    return [];
}
