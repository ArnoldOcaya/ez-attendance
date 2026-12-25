import { useState } from 'react';
import { Text } from 'react-native';
import { useAuth } from '../auth';
import { Button, Card, Field, LinkText, Screen } from '../components';
import { notify } from '../dialogs';
import { text } from '../theme';

/** Also shown right after signing in with a temporary password. */
export function ChangePassword({ navigation }) {
  const { user, changePassword, signOut } = useAuth();
  const forced = user?.mustChangePassword;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');

  const submit = async () => {
    if (next !== repeat) {
      notify('Passwords differ', 'Type the same new password twice.');
      return;
    }
    try {
      await changePassword(current, next);
      notify('Password changed', 'Use your new password from now on.');
      if (!forced) navigation.goBack();
    } catch (error) {
      notify('Could not change password', error.message);
    }
  };

  return (
    <Screen>
      <Card>
        {forced && <Text style={text.body}>You signed in with a temporary password. Choose your own to continue.</Text>}
        <Field icon="lock" label={forced ? 'Temporary password' : 'Current password'} value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" />
        <Field icon="key" label="New password" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
        <Field icon="key" label="Repeat new password" value={repeat} onChangeText={setRepeat} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
        <Text style={text.label}>Use at least 8 characters.</Text>
      </Card>
      <Button title="Save" onPress={submit} />
      {forced && <LinkText onPress={signOut}>Sign out</LinkText>}
    </Screen>
  );
}
