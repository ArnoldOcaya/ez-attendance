import Constants from 'expo-constants';
import { useAuth } from '../auth';
import { Card, MenuRow, Screen } from '../components';
import { confirm, notify } from '../dialogs';

export const confirmSignOut = (signOut) => confirm('Sign out', 'Are you sure you want to sign out?', 'Sign out', signOut);

export function Settings({ navigation }) {
  const { signOut } = useAuth();
  const about = () => notify('EZ-Attendance', `Version ${Constants.expoConfig?.version}\nDeveloped by Obangakene Arnold Pius`);
  return (
    <Screen>
      <Card>
        <MenuRow icon="lock-outline" title="Change password" onPress={() => navigation.navigate('ChangePassword')} />
        <MenuRow icon="information-outline" title="About" onPress={about} />
        <MenuRow icon="logout" title="Sign out" onPress={() => confirmSignOut(signOut)} />
      </Card>
    </Screen>
  );
}
