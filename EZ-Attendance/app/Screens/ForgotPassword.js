import { useState } from 'react';
import { Text } from 'react-native';
import { api } from '../api';
import { Button, Card, Field, LinkText, Screen } from '../components';
import { notify } from '../dialogs';
import { text } from '../theme';

export function ForgotPassword({ navigation }) {
  const [username, setUsername] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  const send = async () => {
    try {
      await api('/auth/forgot', { username });
      setSent(true);
    } catch (error) {
      notify('Could not send a code', error.message);
    }
  };

  const reset = async () => {
    try {
      await api('/auth/reset', { username, code, newPassword: password });
      notify('Password changed', 'Sign in with your new password.');
      navigation.goBack();
    } catch (error) {
      notify('Could not change password', error.message);
    }
  };

  if (!sent) {
    return (
      <Screen>
        <Card>
          <Text style={text.body}>We will email you a code to set a new password. No access to your email? Ask a lecturer to reset it for you.</Text>
          <Field icon="user-o" label="Student number or email" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        </Card>
        <Button title="Send code" disabled={!username.trim()} onPress={send} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Card>
        <Text style={text.body}>If that account exists, a code is on its way to its email address. It works for 30 minutes.</Text>
        <Field icon="envelope-o" label="Code from the email" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} />
        <Field icon="key" label="New password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
        <Text style={text.label}>Use at least 8 characters.</Text>
      </Card>
      <Button title="Change password" disabled={!code.trim() || !password} onPress={reset} />
      <LinkText onPress={() => setSent(false)}>Send another code</LinkText>
    </Screen>
  );
}
