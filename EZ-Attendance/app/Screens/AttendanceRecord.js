import { useState } from 'react';
import { Text } from 'react-native';
import { Button, Card, CourseUnitPicker, Empty, Loaded, Screen, Table, useSemester } from '../components';
import { CheckRow } from '../CheckRow';
import { notify } from '../dialogs';
import { shareCsv } from '../shareCsv';
import { text } from '../theme';
import { useApi } from '../useApi';

const columns = [{ title: 'Student', flex: 4 }, { title: 'Present', flex: 2 }, { title: 'Excused', flex: 2 }, { title: 'Missed', flex: 2 }, { title: '%', flex: 1.4 }];

export function AttendanceRecord() {
  const [unit, setUnit] = useState(null);
  const [lowOnly, setLowOnly] = useState(false);
  const { semester, picker } = useSemester();
  const record = useApi(unit && semester && `/course-units/${unit.id}/attendance?semester=${semester.id}`);

  const share = async ({ name, totalClasses }, students) => {
    try {
      await shareCsv(`${name} ${semester.name} attendance`, [
        ['Name', 'Student number', 'Present', 'Excused', 'Missed', 'Total classes', 'Percentage'],
        ...students.map((s) => [s.name, s.studentNumber, s.attended, s.excused, s.missed, totalClasses, s.percentage ?? '']),
      ]);
    } catch {
      notify('Could not share the report', 'Please try again.');
    }
  };

  const report = ({ courseUnit, requiredPercentage }) => {
    if (courseUnit.students.length === 0) return <Empty>No students on this class list.</Empty>;
    const low = courseUnit.students.filter((s) => s.low);
    const shown = lowOnly ? low : courseUnit.students;
    return (
      <>
        <Card>
          <Text style={text.label}>Classes finished: {courseUnit.totalClasses}. Excused classes are left out of the percentage.</Text>
          <CheckRow label={`Only below ${requiredPercentage}% (${low.length})`} checked={lowOnly} onToggle={() => setLowOnly(!lowOnly)} />
          <Table
            columns={columns}
            rows={shown.map((s) => ({ id: s.id, low: s.low, cells: [`${s.name}\n${s.studentNumber}`, s.attended, s.excused, s.missed, s.percentage ?? '–'] }))}
          />
        </Card>
        <Button title="Share report (CSV)" disabled={shown.length === 0} onPress={() => share(courseUnit, shown)} />
      </>
    );
  };

  return (
    <Screen>
      <CourseUnitPicker value={unit} onChange={setUnit} />
      {picker}
      {unit && semester && <Loaded request={record} render={report} />}
    </Screen>
  );
}
