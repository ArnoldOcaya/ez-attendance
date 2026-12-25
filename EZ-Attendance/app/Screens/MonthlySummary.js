import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Card, Empty, Loaded, Screen, Table } from '../components';
import { text } from '../theme';
import { useApi } from '../useApi';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const columns = [{ title: 'Student', flex: 4 }, { title: 'Attended', flex: 2 }, { title: 'Excused', flex: 2 }, { title: 'Missed', flex: 2 }];

export function MonthlySummary() {
  const [date, setDate] = useState(() => new Date());
  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const report = useApi(`/reports/monthly?month=${month}`);
  const move = (by) => setDate(new Date(date.getFullYear(), date.getMonth() + by, 1));

  return (
    <Screen>
      <View style={styles.months}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={8} onPress={() => move(-1)}>
          <MaterialCommunityIcons name="chevron-left" size={32} color="black" />
        </Pressable>
        <Text style={[text.title, styles.month]}>{MONTHS[date.getMonth()]} {date.getFullYear()}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" hitSlop={8} onPress={() => move(1)}>
          <MaterialCommunityIcons name="chevron-right" size={32} color="black" />
        </Pressable>
      </View>
      <Loaded
        request={report}
        render={({ courseUnits }) => (courseUnits.length === 0 ? <Empty>No classes this month.</Empty> : courseUnits.map((unit) => (
          <Card key={unit.key}>
            <Text style={text.title}>{unit.name}</Text>
            <Text style={text.label}>{unit.semester} · Total classes: {unit.totalClasses}</Text>
            <Table columns={columns} rows={unit.students.map((s) => ({ id: s.id, cells: [s.name, s.attended, s.excused, s.missed] }))} />
          </Card>
        )))}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  months: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  month: { minWidth: 180, textAlign: 'center' },
});
