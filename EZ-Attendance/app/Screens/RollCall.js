import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Button, Card, Empty, LinkText, Loaded, Screen } from '../components';
import { CheckRow } from '../CheckRow';
import { confirm, notify } from '../dialogs';
import { text } from '../theme';
import { useApi } from '../useApi';

const METHODS = { qr: 'Scanned in', manual: 'Marked by you', offline: 'Late scan, accepted by you' };

/** The class list for one class, open or past. Tick to mark present; untick to undo. */
export function RollCall({ route }) {
  const { classId } = route.params;
  const roll = useApi(`/classes/${classId}/roll`);
  const [selected, setSelected] = useState([]);

  const send = async (path, body = {}) => {
    try {
      await api(`/classes/${classId}/${path}`, body);
      roll.reload();
      return true;
    } catch (error) {
      notify('Could not save', error.message);
      return false;
    }
  };

  const toggle = (student) => {
    if (student.method) {
      confirm('Mark absent', `Remove ${student.name}'s attendance for this class?`, 'Remove', () => send(`attendance/${student.id}/remove`));
    } else {
      setSelected((ids) => (ids.includes(student.id) ? ids.filter((id) => id !== student.id) : [...ids, student.id]));
    }
  };

  const save = async () => {
    if (await send('attendance', { studentIds: selected })) setSelected([]);
  };

  return (
    <Screen>
      <Loaded
        request={roll}
        render={({ students }) => {
          if (students.length === 0) return <Empty>No students on this class list.</Empty>;
          const late = students.filter((s) => s.scannedAt && !s.method);
          return (
            <>
              {late.length > 0 && (
                <Card>
                  <Text style={text.title}>Late scans to check</Text>
                  <Text style={text.label}>These students' phones were offline. Accept only those you know were in class.</Text>
                  {late.map((student) => (
                    <View key={student.id} style={styles.late}>
                      <View style={styles.name}>
                        <Text style={text.body}>{student.name}</Text>
                        <Text style={text.label}>Code shown {student.scannedAt}, sent {student.submittedAt}</Text>
                      </View>
                      <LinkText onPress={() => send('attendance', { studentIds: [student.id] })}>Accept</LinkText>
                      <LinkText onPress={() => send(`late-scans/${student.id}/reject`)}>Reject</LinkText>
                    </View>
                  ))}
                </Card>
              )}
              <Card>
                <Text style={text.label}>{students.filter((s) => s.method).length} of {students.length} present</Text>
                {students.map((student) => (
                  <CheckRow
                    key={student.id}
                    label={student.name}
                    detail={METHODS[student.method] ?? (student.excused ? 'Excused' : student.studentNumber)}
                    checked={Boolean(student.method) || selected.includes(student.id)}
                    onToggle={() => toggle(student)}
                  />
                ))}
              </Card>
              <Button title={selected.length ? `Mark ${selected.length} present` : 'Mark present'} disabled={selected.length === 0} onPress={save} />
            </>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  late: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1 },
});
