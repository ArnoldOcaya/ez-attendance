<?php
declare(strict_types=1);

function requiredPercentage(): int
{
    return (int) env('REQUIRED_PERCENTAGE', '75');
}

/**
 * One row per enrollment with its totals. A class counts once it has ended, so nobody is absent from
 * one that is still open. Excused classes count neither for nor against the
 * student, so they are left out of the percentage. The percentage is null before any class counts.
 */
function attendanceTotals(string $filter, array $params, string $classFilter = ''): array
{
    $rows = query(
        "WITH marks AS (
             SELECT e.student_id, e.course_unit_id, e.semester_id, k.id AS class_id,
                    a.class_id IS NOT NULL AS attended,
                    a.class_id IS NULL AND p.id IS NOT NULL AS excused
             FROM enrollments e
             JOIN course_units c ON c.id = e.course_unit_id
             LEFT JOIN classes k ON k.course_unit_id = e.course_unit_id AND k.semester_id = e.semester_id
                  AND k.ends_at <= now() $classFilter
             LEFT JOIN attendance a ON a.class_id = k.id AND a.student_id = e.student_id
             LEFT JOIN apologies p ON p.student_id = e.student_id AND p.course_unit_id = e.course_unit_id
                  AND p.absent_on = k.starts_at::date AND p.status = 'accepted'
             WHERE $filter
         )
         SELECT m.course_unit_id, c.name AS course_unit, m.semester_id, t.name AS semester,
                s.id, s.name, s.student_number, count(m.class_id) AS total,
                count(*) FILTER (WHERE m.attended) AS attended,
                count(*) FILTER (WHERE m.excused) AS excused
         FROM marks m
         JOIN course_units c ON c.id = m.course_unit_id
         JOIN semesters t ON t.id = m.semester_id
         JOIN students s ON s.id = m.student_id
         GROUP BY m.course_unit_id, c.id, m.semester_id, t.id, s.id
         ORDER BY c.name, c.id, t.starts_on, s.name, s.id",
        $params
    )->fetchAll();

    return array_map(function (array $r): array {
        $counted = $r['total'] - $r['excused'];
        // Compare exact numbers, so 74.6% is not rounded up into a pass.
        $low = $counted > 0 && $r['attended'] * 100 < requiredPercentage() * $counted;
        return $r + [
            'missed' => $counted - $r['attended'],
            'percentage' => $counted > 0 ? (int) floor($r['attended'] * 100 / $counted) : null,
            'low' => $low,
        ];
    }, $rows);
}

/** Groups attendanceTotals() rows into course units with their students. */
function byCourseUnit(array $rows): array
{
    $units = [];
    foreach ($rows as $r) {
        $key = "{$r['course_unit_id']}-{$r['semester_id']}";
        $units[$key] ??= [
            'key' => $key,
            'id' => $r['course_unit_id'],
            'name' => $r['course_unit'],
            'semester' => $r['semester'],
            'totalClasses' => $r['total'],
            'students' => [],
        ];
        $units[$key]['students'][] = [
            'id' => $r['id'],
            'name' => $r['name'],
            'studentNumber' => $r['student_number'],
        ] + array_intersect_key($r, array_flip(['attended', 'excused', 'missed', 'percentage', 'low']));
    }
    return array_values($units);
}

function courseUnitAttendance(int $courseUnitId): array
{
    $unit = ownCourseUnit(requireUser('lecturer'), $courseUnitId);
    $semesterId = requestedSemesterId();
    $units = byCourseUnit(attendanceTotals(
        'e.course_unit_id = :unit AND e.semester_id = :semester',
        ['unit' => $courseUnitId, 'semester' => $semesterId]
    ));
    return [
        'courseUnit' => $units[0] ?? $unit + ['totalClasses' => 0, 'students' => []],
        'requiredPercentage' => requiredPercentage(),
    ];
}

function monthlyReport(): array
{
    $lecturer = requireUser('lecturer');
    $month = $_GET['month'] ?? '';
    if (!is_string($month) || !preg_match('/^2\d{3}-(0[1-9]|1[0-2])$/', $month)) {
        throw new ApiError(422, 'Month must look like 2024-06.');
    }
    $units = byCourseUnit(attendanceTotals(
        'c.lecturer_id = :lecturer',
        ['lecturer' => $lecturer['id'], 'month' => $month],
        "AND k.starts_at >= to_date(:month, 'YYYY-MM') AND k.starts_at < to_date(:month, 'YYYY-MM') + interval '1 month'"
    ));
    // Units with no classes that month would only add rows of zeros.
    return ['courseUnits' => array_values(array_filter($units, fn($unit) => $unit['totalClasses'] > 0))];
}

function myAttendance(): array
{
    $rows = attendanceTotals(
        'e.student_id = :student AND e.semester_id = :semester',
        ['student' => requireUser('student')['id'], 'semester' => requestedSemesterId()]
    );
    return [
        'courseUnits' => array_map(
            fn($r) => ['id' => $r['course_unit_id'], 'name' => $r['course_unit'], 'totalClasses' => $r['total']]
                + array_intersect_key($r, array_flip(['attended', 'excused', 'missed', 'percentage', 'low'])),
            $rows
        ),
        'requiredPercentage' => requiredPercentage(),
    ];
}
