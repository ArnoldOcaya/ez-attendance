import { useState } from 'react';
import { Text } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { Button, Card, Field, LinkText, Loaded, Screen } from '../components';
import { confirm, notify } from '../dialogs';
import { text } from '../theme';
import { useApi } from '../useApi';

const showPassword = (name, password) => notify('Temporary password', `Give this to ${name}. It is shown only once:\n\n${password}`);

export function AdminLecturers() {
  const { user } = useAuth();
  const overview = useApi('/admin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const add = async () => {
    try {
      const { temporaryPassword } = await api('/admin/lecturers', { name, email });
      showPassword(name, temporaryPassword);
      setName('');
      setEmail('');
      overview.reload();
    } catch (error) {
      notify('Could not add the lecturer', error.message);
    }
  };

  const reset = (lecturer) => confirm('Reset password', `${lecturer.name} will be signed out and need a temporary password.`, 'Reset', async () => {
    try {
      const { temporaryPassword } = await api(`/admin/lecturers/${lecturer.id}/reset-password`, {});
      showPassword(lecturer.name, temporaryPassword);
    } catch (error) {
      notify('Could not reset password', error.message);
    }
  });

  return (
    <Screen>
      <Card>
        <Text style={text.title}>Add a lecturer</Text>
        <Field icon="user-o" label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field icon="envelope-o" label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
        <Button title="Add lecturer" disabled={!name.trim() || !email.trim()} onPress={add} />
      </Card>
      <Loaded
        request={overview}
        render={({ lecturers }) => lecturers.map((lecturer) => (
          <Card key={lecturer.id}>
            <Text style={text.body}>{lecturer.name}{lecturer.isAdmin ? ' (administrator)' : ''}</Text>
            <Text style={text.label}>{lecturer.email}</Text>
            {lecturer.id !== user?.id && <LinkText onPress={() => reset(lecturer)}>Reset password</LinkText>}
          </Card>
        ))}
      />
    </Screen>
  );
}
