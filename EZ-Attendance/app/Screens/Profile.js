import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { Card, Empty, Loaded, Screen } from '../components';
import { colors, text } from '../theme';
import { useApi } from '../useApi';

export function Profile() {
  const { user } = useAuth();
  const units = useApi('/course-units');
  if (!user) return null;

  const details = [['Name', user.name], user.studentNumber && ['Student number', user.studentNumber], ['Email', user.email]].filter(Boolean);
  return (
    <Screen>
      <Card>
        {details.map(([label, value]) => (
          <View key={label}>
            <Text style={text.label}>{label}</Text>
            <Text style={text.body}>{value}</Text>
          </View>
        ))}
      </Card>
      <Card>
        <Text style={text.title}>Course units</Text>
        <Loaded
          request={units}
          render={({ courseUnits }) => (courseUnits.length
            ? courseUnits.map((unit) => <Text key={unit.id} style={styles.unit}>{unit.name}</Text>)
            : <Empty>No course units yet.</Empty>)}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  unit: { ...text.body, backgroundColor: colors.accent, borderRadius: 6, padding: 12 },
});
