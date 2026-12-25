import { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import QRCode from 'react-native-qrcode-svg';
import { api } from '../api';
import { Button, Card, CourseUnitPicker, Loading, Screen } from '../components';
import { confirm, notify } from '../dialogs';
import { text } from '../theme';

/** Shows a code that keeps changing. Codes are fetched minutes ahead, in case the connection drops. */
function LiveQR({ classId }) {
  useKeepAwake();
  const { width } = useWindowDimensions();
  const [code, setCode] = useState(null);
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    let batch = null;
    let fetching = false;
    let nextTry = 0;
    let active = true;

    const tick = async () => {
      const now = Date.now();
      const index = batch ? Math.floor((now - batch.start) / batch.period) : 0;
      setCode(batch?.codes[index] ?? null);

      const low = !batch || index > batch.codes.length / 2;
      if (!low || fetching || now < nextTry) return;
      fetching = true;
      try {
        const { codes, period, elapsed } = await api(`/classes/${classId}/qr`);
        if (!active) return;
        batch = { codes, period: period * 1000, start: Date.now() - elapsed * 1000 };
        setCode(codes[0]);
        setProblem(null);
      } catch (error) {
        nextTry = Date.now() + 3000;
        if (active) setProblem(error.message);
      } finally {
        fetching = false;
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [classId]);

  if (!code) return problem ? <Text style={[text.body, styles.centered]}>{problem}</Text> : <Loading />;
  return (
    <View style={styles.quietZone} accessibilityLabel="Class QR code">
      <QRCode value={code} size={Math.min(width - 100, 420)} />
    </View>
  );
}

export function StartClass({ navigation }) {
  const [unit, setUnit] = useState(null);
  const [session, setSession] = useState(null);

  const start = async () => {
    try {
      setSession((await api('/classes', { courseUnitId: unit.id })).class);
    } catch (error) {
      notify('Could not start the class', error.message);
    }
  };

  const end = () => confirm('End class', 'Students will no longer be able to scan in.', 'End class', async () => {
    try {
      await api(`/classes/${session.id}/end`, {});
      navigation.goBack();
    } catch (error) {
      notify('Could not end the class', error.message);
    }
  });

  if (!session) {
    return (
      <Screen>
        <CourseUnitPicker value={unit} onChange={setUnit} />
        <Text style={[text.label, styles.centered]}>If this course unit already has a class open, you will go back to it.</Text>
        <Button title="Start class" disabled={!unit} onPress={start} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Card style={styles.qr}>
        <Text style={text.heading}>{session.courseUnit.name}</Text>
        <LiveQR classId={session.id} />
        <Text style={[text.label, styles.centered]}>Students scan this to sign attendance. It keeps changing, so photos of it stop working.</Text>
      </Card>
      <Button title="Call the roll" onPress={() => navigation.navigate('RollCall', { classId: session.id })} />
      <Button title="End class" secondary onPress={end} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  qr: { alignItems: 'center' },
  quietZone: { padding: 12, backgroundColor: 'white' },
});
