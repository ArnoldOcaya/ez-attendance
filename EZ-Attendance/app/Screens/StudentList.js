import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Button, Card, CourseUnitPicker, Empty, LinkText, Loaded, Screen } from '../components';
import { confirm, notify } from '../dialogs';
import { text } from '../theme';
import { useApi } from '../useApi';

export function StudentList({ navigation }) {
  const [unit, setUnit] = useState(null);
  const students = useApi(unit && `/course-units/${unit.id}/students`);

  const resetPassword = (student) => confirm(
    'Reset password',
    `${student.name} will be signed out and need a temporary password to sign in again.`,
    'Reset',
    async () => {
      try {
        const { temporaryPassword } = await api(`/students/${student.id}/reset-password`, {});
        notify('Temporary password', `Give this to ${student.name}. It is shown only once:\n\n${temporaryPassword}`);
      } catch (error) {
        notify('Could not reset password', error.message);
      }
    }
  );

  const remove = (student) => confirm(
    'Remove student',
    `Take ${student.name} off this semester's ${unit.name} class list? Adding them back restores their attendance.`,
    'Remove',
    async () => {
      try {
        await api(`/course-units/${unit.id}/students/${student.id}/remove`, {});
        students.reload();
      } catch (error) {
        notify('Could not remove the student', error.message);
      }
    }
  );

  return (
    <Screen>
      <CourseUnitPicker value={unit} onChange={setUnit} />
      {unit && (
        <Loaded
          request={students}
          render={({ students: list }) => (
            <>
              <Button title="Import a class list" secondary onPress={() => navigation.navigate('ImportStudents', { unit })} />
              {list.length === 0 && <Empty>No students on this semester's class list yet.</Empty>}
              {list.map((student) => (
                <Card key={student.id} style={styles.student}>
                  <View>
                    <Text style={text.body}>{student.name}</Text>
                    <Text style={text.label}>{student.studentNumber}</Text>
                  </View>
                  <View style={styles.actions}>
                    <LinkText onPress={() => resetPassword(student)}>Reset password</LinkText>
                    <LinkText onPress={() => remove(student)}>Remove</LinkText>
                  </View>
                </Card>
              ))}
            </>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  student: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', padding: 14 },
  actions: { flexDirection: 'row', marginLeft: 'auto' },
});
