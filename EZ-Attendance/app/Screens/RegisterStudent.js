import { useState } from 'react';
import { Text } from 'react-native';
import { api } from '../api';
import { Button, Card, Empty, Field, Loaded, Screen } from '../components';
import { CheckRow } from '../CheckRow';
import { notify } from '../dialogs';
import { text } from '../theme';
import { useApi } from '../useApi';

export function RegisterStudent({ navigation }) {
  const units = useApi('/course-units');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [courseUnitIds, setCourseUnitIds] = useState([]);

  const toggle = (id) => setCourseUnitIds((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));

  const submit = async () => {
    try {
      const { student, temporaryPassword } = await api('/students', { name, email, studentNumber, courseUnitIds });
      notify('Student registered', temporaryPassword
        ? `Give this temporary password to ${student.name}. It is shown only once:\n\n${temporaryPassword}`
        : `${student.name} already had an account and is now on the selected class lists.`);
      setName('');
      setEmail('');
      setStudentNumber('');
    } catch (error) {
      notify('Could not register student', error.message);
    }
  };

  return (
    <Screen>
      <Button title="Import a class list" secondary onPress={() => navigation.navigate('ImportStudents')} />
      <Card>
        <Field icon="user-o" label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field icon="envelope-o" label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
        <Field icon="id-card-o" label="Student number" value={studentNumber} onChangeText={setStudentNumber} autoCapitalize="characters" autoCorrect={false} />
      </Card>
      <Card>
        <Text style={text.title}>Course units</Text>
        <Loaded
          request={units}
          render={({ courseUnits }) => (courseUnits.length
            ? courseUnits.map((unit) => <CheckRow key={unit.id} label={unit.name} checked={courseUnitIds.includes(unit.id)} onToggle={() => toggle(unit.id)} />)
            : <Empty>You have no course units yet.</Empty>)}
        />
      </Card>
      <Button title="Register" onPress={submit} />
    </Screen>
  );
}
