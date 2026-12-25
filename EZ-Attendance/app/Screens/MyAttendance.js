import { StyleSheet, Text, View } from 'react-native';
import { Card, Empty, Loaded, Screen, useSemester } from '../components';
import { colors, text } from '../theme';
import { useApi } from '../useApi';

export function MyAttendance() {
  const { semester, picker } = useSemester();
  const request = useApi(semester && `/attendance?semester=${semester.id}`);
  return (
    <Screen>
      {picker}
      {semester && (
        <Loaded
          request={request}
          render={({ courseUnits, requiredPercentage }) => (courseUnits.length ? courseUnits.map((unit) => (
            <Card key={unit.id}>
              <Text style={text.title}>{unit.name}</Text>
              {unit.totalClasses === 0 ? <Text style={text.label}>No classes yet</Text> : (
                <>
                  <View style={styles.bar}>
                    <View style={{ flex: unit.attended, backgroundColor: colors.present }} />
                    <View style={{ flex: unit.excused, backgroundColor: colors.excused }} />
                    <View style={{ flex: unit.missed, backgroundColor: colors.absent }} />
                  </View>
                  <View style={styles.legend}>
                    <Text style={[text.body, { color: colors.present }]}>Present {unit.attended}</Text>
                    {unit.excused > 0 && <Text style={[text.body, { color: colors.excused }]}>Excused {unit.excused}</Text>}
                    <Text style={[text.body, { color: colors.absent }]}>Absent {unit.missed}</Text>
                    {unit.percentage !== null && <Text style={text.body}>{unit.percentage}%</Text>}
                  </View>
                  {unit.low && <Text style={[text.label, { color: colors.absent }]}>Below the required {requiredPercentage}%</Text>}
                </>
              )}
            </Card>
          )) : <Empty>You were not on any class lists this semester.</Empty>)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', height: 18, borderRadius: 9, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
});
