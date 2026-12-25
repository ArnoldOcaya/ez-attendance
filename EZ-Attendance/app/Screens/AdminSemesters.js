import { useState } from 'react';
import { Text } from 'react-native';
import { api } from '../api';
import { Button, Card, Field, LinkText, Loaded, Screen } from '../components';
import { notify } from '../dialogs';
import { text } from '../theme';
import { useApi } from '../useApi';

const BLANK = { name: '', startsOn: '', endsOn: '' };

export function AdminSemesters() {
  const overview = useApi('/admin');
  const [form, setForm] = useState(BLANK); // has an id when changing an existing semester
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  const save = async () => {
    try {
      const { id, name, startsOn, endsOn } = form;
      await api(id ? `/admin/semesters/${id}` : '/admin/semesters', { name, startsOn, endsOn });
      setForm(BLANK);
      overview.reload();
    } catch (error) {
      notify('Could not save the semester', error.message);
    }
  };

  return (
    <Screen>
      <Card>
        <Text style={text.title}>{form.id ? 'Change semester' : 'Add a semester'}</Text>
        <Field icon="calendar" label="Name, e.g. 2026/2027 Semester I" value={form.name} onChangeText={set('name')} />
        <Field icon="calendar-o" label="First day (YYYY-MM-DD)" value={form.startsOn} onChangeText={set('startsOn')} autoCorrect={false} />
        <Field icon="calendar-o" label="Last day (YYYY-MM-DD)" value={form.endsOn} onChangeText={set('endsOn')} autoCorrect={false} />
        <Text style={text.label}>Class lists start empty each semester. Lecturers can import them again.</Text>
        <Button title={form.id ? 'Save changes' : 'Add semester'} disabled={!form.name.trim() || !form.startsOn || !form.endsOn} onPress={save} />
        {form.id && <LinkText onPress={() => setForm(BLANK)}>Cancel</LinkText>}
      </Card>
      <Loaded
        request={overview}
        render={({ semesters }) => semesters.map((semester) => (
          <Card key={semester.id}>
            <Text style={text.body}>{semester.name}{semester.current ? ' (now)' : ''}</Text>
            <Text style={text.label}>{semester.startsOn} to {semester.endsOn}</Text>
            <LinkText onPress={() => setForm(semester)}>Change</LinkText>
          </Card>
        ))}
      />
    </Screen>
  );
}
