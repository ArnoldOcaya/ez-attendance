import { StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth';
import { Banner, Card, MenuRow, Screen } from '../components';
import { useWaitingScans } from '../scanQueue';
import { useApi } from '../useApi';

export function StudentHome({ navigation }) {
  const { user } = useAuth();
  const waiting = useWaitingScans(user?.id);
  const { data } = useApi(user && '/attendance');
  const low = data?.courseUnits.filter((unit) => unit.low) ?? [];

  return (
    <Screen>
      <Text style={styles.welcome}>Welcome {user?.name}</Text>
      {waiting > 0 && <Banner>{waiting === 1 ? '1 scan is' : `${waiting} scans are`} saved on this phone and will be sent when you are back online. Keep the app open.</Banner>}
      {low.length > 0 && <Banner warning>Your attendance is below {data.requiredPercentage}% in {low.map((unit) => unit.name).join(', ')}.</Banner>}
      <Card>
        <MenuRow icon="qrcode-scan" title="Sign attendance" onPress={() => navigation.navigate('ScanQR')} />
        <MenuRow icon="chart-bar" title="My attendance" onPress={() => navigation.navigate('MyAttendance')} />
        <MenuRow icon="message-text-outline" title="Send an apology" onPress={() => navigation.navigate('SendApology')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { fontSize: 32, fontWeight: 'bold', color: 'black' },
});
