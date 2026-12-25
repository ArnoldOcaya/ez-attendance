import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { api } from '../api';
import { Button, Card, CourseUnitPicker, Loaded, Screen, Select } from '../components';
import { notify } from '../dialogs';
import { colors, text } from '../theme';
import { useApi } from '../useApi';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STATUS = { pending: 'Waiting for your lecturer', accepted: 'Accepted: you are excused', rejected: 'Not accepted' };
const pad = (n) => String(n).padStart(2, '0');

/** Two weeks either side of today, today first, then upcoming days, then past ones. */
function classDates() {
  const today = new Date();
  const offsets = [...Array.from({ length: 15 }, (_, i) => i), ...Array.from({ length: 14 }, (_, i) => -1 - i)];
  return offsets.map((offset) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const name = { 0: 'Today', 1: 'Tomorrow', [-1]: 'Yesterday' }[offset] ?? DAYS[d.getDay()];
    return { id: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, name: `${name}, ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}` };
  });
}

export function SendApology() {
  const [dates] = useState(classDates);
  const [unit, setUnit] = useState(null);
  const [date, setDate] = useState(dates[0]);
  const [reason, setReason] = useState('');
  const sent = useApi('/apologies');

  const submit = async () => {
    try {
      await api('/apologies', { courseUnitId: unit.id, absentOn: date.id, reason });
      notify('Apology sent', `Your ${unit.name} lecturer will accept or reject it.`);
      setReason('');
      sent.reload();
    } catch (error) {
      notify('Could not send the apology', error.message);
    }
  };

  return (
    <Screen>
      <CourseUnitPicker value={unit} onChange={setUnit} />
      <Select label="Class date" options={dates} value={date} onChange={setDate} optional={false} />
      <TextInput
        accessibilityLabel="Reason for missing class"
        placeholder="Reason for missing class"
        placeholderTextColor={colors.muted}
        style={styles.reason}
        multiline
        maxLength={1000}
        value={reason}
        onChangeText={setReason}
      />
      <Button title="Send apology" disabled={!unit || !reason.trim()} onPress={submit} />
      <Loaded
        request={sent}
        render={({ apologies }) => apologies.map((apology) => (
          <Card key={apology.id}>
            <Text style={text.body}>{apology.courseUnit}, {apology.absentOn}</Text>
            <Text style={text.label}>{apology.reason}</Text>
            <Text style={text.label}>{STATUS[apology.status]}</Text>
          </Card>
        ))}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  reason: { minHeight: 120, backgroundColor: 'white', borderRadius: 10, padding: 14, fontSize: 16, color: colors.text, textAlignVertical: 'top' },
});
