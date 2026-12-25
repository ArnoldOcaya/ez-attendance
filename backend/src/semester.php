<?php
declare(strict_types=1);

const SEMESTER_COLUMNS = 'id, name, starts_on::text AS "startsOn", ends_on::text AS "endsOn",
    current_date BETWEEN starts_on AND ends_on AS current';

/** The semester running today. Class lists can only change, and classes only start, during one. */
function currentSemester(): array
{
    return row('SELECT id, name, starts_on, ends_on FROM semesters WHERE current_date BETWEEN starts_on AND ends_on')
        ?? throw new ApiError(409, 'No semester is running today. Ask an administrator to add one.');
}

/** The semester a report asks for with ?semester=ID, otherwise the current one. */
function requestedSemesterId(): int
{
    if (!isset($_GET['semester'])) {
        return currentSemester()['id'];
    }
    $id = validId($_GET['semester']) ?? throw new ApiError(422, 'Invalid semester.');
    return row('SELECT id FROM semesters WHERE id = ?', [$id])['id'] ?? throw new ApiError(404, 'Semester not found.');
}

function listSemesters(): array
{
    requireUser();
    return ['semesters' => query('SELECT ' . SEMESTER_COLUMNS . ' FROM semesters ORDER BY starts_on DESC')->fetchAll()];
}
