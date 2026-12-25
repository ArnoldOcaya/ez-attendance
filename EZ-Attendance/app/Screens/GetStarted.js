import { StyleSheet, Text, View } from 'react-native';
import { Button, Logo, Screen } from '../components';
import { colors, text } from '../theme';

export function GetStarted({ navigation }) {
  return (
    <Screen inset>
      <View style={styles.middle}>
        <Logo />
        <Text style={[text.heading, styles.name]}>EZ-Attendance</Text>
        <Text style={styles.tagline}>Attendance Tracking System</Text>
      </View>
      <Button title="GET STARTED" onPress={() => navigation.navigate('Login')} />
      <Text style={styles.copyright}>© 2026 Obangakene Arnold Pius</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  middle: { flex: 1, justifyContent: 'center', gap: 8 },
  name: { fontFamily: 'MadimiOne', fontWeight: 'normal', fontSize: 36 },
  tagline: { ...text.body, color: colors.muted, textAlign: 'center' },
  copyright: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 8 },
});
