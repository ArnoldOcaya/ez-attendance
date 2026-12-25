import { Text } from 'react-native';
import { Card, Screen } from '../components';
import { text } from '../theme';

const SUPPORT_EMAIL = 'ez-oba-help@gmail.com';

export function AccountHelp() {
  return (
    <Screen>
      <Card>
        <Text style={text.title}>Students</Text>
        <Text style={text.body}>
          Ask any lecturer who teaches you. They can register you and give you a temporary password to sign in with.
        </Text>
      </Card>
      <Card>
        <Text style={text.title}>Lecturers</Text>
        <Text style={text.body}>
          Ask your administrator, or email {SUPPORT_EMAIL} from your organization address.
        </Text>
      </Card>
    </Screen>
  );
}
