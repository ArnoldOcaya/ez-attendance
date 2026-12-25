import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LinkText } from '../components';
import { LecturerPicture, RecordPicture, ScanPicture } from '../illustrations';
import { storage } from '../storage';
import { colors, text } from '../theme';

const slides = [
  {
    Picture: ScanPicture,
    title: 'Welcome to\nEZ-Attendance',
    subtitle: "Sign in, scan your lecturer's QR code, and your attendance is recorded.",
  },
  {
    Picture: RecordPicture,
    title: 'Attendance records',
    subtitle: 'See how many classes you have attended and missed in each course unit.',
  },
  {
    Picture: LecturerPicture,
    title: 'Made for lecturers too',
    subtitle: 'Start a class, call the roll, and share attendance reports.',
  },
];

export function Onboarding({ navigation }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const list = useRef(null);
  const last = index === slides.length - 1;

  const finish = async () => {
    await storage.set('onboarded', '1').catch(() => {});
    navigation.replace('GetStarted');
  };
  const next = () => {
    list.current?.scrollTo({ x: (index + 1) * width });
    setIndex(index + 1);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        ref={list}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {slides.map(({ Picture, title, subtitle }) => (
          <View key={title} style={[styles.slide, { width }]}>
            <View style={styles.picture}><Picture /></View>
            <Text style={text.heading}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {slides.map((slide, i) => <View key={slide.title} style={[styles.dot, i === index && styles.dotActive]} />)}
      </View>
      <Button title={last ? 'Finish' : 'Next'} onPress={last ? finish : next} />
      <View style={{ opacity: last ? 0 : 1 }} pointerEvents={last ? 'none' : 'auto'}>
        <LinkText onPress={finish}>Skip</LinkText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingBottom: 16 },
  slide: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  picture: { width: '100%', flex: 1, maxHeight: 360 },
  subtitle: { ...text.body, color: colors.primary, textAlign: 'center', maxWidth: 360 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 20 },
  dot: { height: 4, width: 10, borderRadius: 2, backgroundColor: 'grey' },
  dotActive: { width: 25, backgroundColor: colors.primary },
});
