import { useState } from 'react';
import { CourseUnitPicker, Empty, Loaded, MenuRow, Screen, useSemester } from '../components';
import { useApi } from '../useApi';

export function ClassHistory({ navigation }) {
  const [unit, setUnit] = useState(null);
  const { semester, picker } = useSemester();
  const request = useApi(unit && semester && `/course-units/${unit.id}/classes?semester=${semester.id}`);

  const describe = (c) => [
    c.open ? `${c.startsAt} (open now)` : c.startsAt,
    `${c.present} of ${c.enrolled} present`,
    c.lateScans > 0 && `${c.lateScans} late ${c.lateScans === 1 ? 'scan' : 'scans'} to check`,
  ].filter(Boolean).join('\n');

  return (
    <Screen>
      <CourseUnitPicker value={unit} onChange={setUnit} />
      {picker}
      {unit && semester && (
        <Loaded
          request={request}
          render={({ classes }) => (classes.length ? classes.map((c) => (
            <MenuRow
              key={c.id}
              icon={c.lateScans ? 'account-clock' : 'calendar-check'}
              title={describe(c)}
              onPress={() => navigation.navigate('RollCall', { classId: c.id })}
            />
          )) : <Empty>No classes in this semester yet.</Empty>)}
        />
      )}
    </Screen>
  );
}
