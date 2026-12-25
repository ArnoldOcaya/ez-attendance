import { useState } from 'react';
import { Text } from 'react-native';
import { useAuth } from '../auth';
import { Button, Card, Field, LinkText, Logo, Screen } from '../components';
import { notify } from '../dialogs';
import { text } from '../theme';

export function Login({ navigation }) {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const submit = async () => {
    if (!username.trim() || !password) {
      notify('Missing details', 'Enter both your username and password.');
      return;
    }
    try {
      await signIn(username.trim(), password);
    } catch (error) {
      notify('Could not sign in', error.message);
    }
  };

  return (
    <Screen>
      <Logo />
      <Text style={text.heading}>Login</Text>
      <Card>
        <Field icon="user-o" label="Student number or email" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username" />
        <Field icon="lock" label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={submit} />
      </Card>
      <Button title="Log in" onPress={submit} />
      <LinkText onPress={() => navigation.navigate('ForgotPassword')}>Forgot your password?</LinkText>
      <LinkText onPress={() => navigation.navigate('AccountHelp')}>Don't have an account?</LinkText>
    </Screen>
  );
}
