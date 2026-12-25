import { Image, StyleSheet, Text, View } from 'react-native';
import { Button, Logo, Screen } from '../components';
import { colors, text } from '../theme';

export function GetStarted({ navigation }) {
  return (
    <Screen inset>
      <Logo />
      <Text style={[text.heading, styles.heading]}>Attendance Tracking System</Text>
      <View style={styles.developer}>
        <Image style={styles.photo} source={require('../assets/dev.png')} accessibilityLabel="Obangakene Arnold Pius" />
        <Text style={text.label}>Developed by</Text>
        <Text style={styles.name}>OBANGAKENE Arnold Pius</Text>
        <Text style={styles.name}>21/U/0262/GCS/PS</Text>
      </View>
      <Button title="GET STARTED" onPress={() => navigation.navigate('Login')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: 'MadimiOne', fontWeight: 'normal' },
  developer: { alignItems: 'center', gap: 6, marginVertical: 16 },
  photo: { width: 200, height: 200, borderRadius: 100, marginBottom: 12 },
  name: { fontSize: 16, fontWeight: 'bold', color: colors.text },
});
