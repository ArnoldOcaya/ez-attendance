import { useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { api } from '../api';
import { useAuth } from '../auth';
import { Button, Empty, Loading, Screen } from '../components';
import { notify } from '../dialogs';
import { describeScan, saveScan } from '../scanQueue';
import { colors, text } from '../theme';

export function ScanQR({ navigation }) {
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [paused, setPaused] = useState(false);
  const busy = useRef(false); // the camera reports the same code many times a second

  const onScan = async ({ data }) => {
    if (busy.current) return;
    busy.current = true;
    setPaused(true);
    try {
      notify(...describeScan(await api('/attendance/scan', { code: data })));
      navigation.goBack();
    } catch (error) {
      if (error.offline && data.startsWith('EZ1.')) {
        await saveScan(user.id, data);
        notify('Saved on your phone', 'You are offline. Your scan will be sent when the connection returns, and your lecturer may need to accept it.');
        navigation.goBack();
      } else {
        notify('Could not sign attendance', error.message);
      }
    }
  };

  const scanAgain = () => {
    busy.current = false;
    setPaused(false);
  };

  if (!permission) return <Screen><Loading /></Screen>;
  if (!permission.granted) {
    return (
      <Screen>
        <Empty>Allow the camera so you can scan your lecturer's QR code.</Empty>
        {permission.canAskAgain
          ? <Button title="Allow camera" onPress={requestPermission} />
          : <Button title="Open settings" onPress={() => Linking.openSettings()} />}
      </Screen>
    );
  }
  return (
    <View style={styles.screen}>
      <Text style={[text.body, styles.hint]}>Point your camera at the lecturer's QR code.</Text>
      <CameraView style={styles.camera} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={paused ? undefined : onScan} />
      <View style={styles.footer}>{paused && <Button title="Scan again" onPress={scanAgain} />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  hint: { textAlign: 'center', padding: 16 },
  camera: { flex: 1 },
  footer: { minHeight: 100, justifyContent: 'center' },
});
