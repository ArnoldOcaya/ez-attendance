import { useRef, useState } from 'react';
import { FlatList, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LinkText } from '../components';
import { storage } from '../storage';
import { colors, text } from '../theme';

const slides = [
  {
    image: require('../assets/image1.png'),
    title: 'Welcome to EZ-Attendance',
    subtitle: "Sign in, scan your lecturer's QR code, and your attendance is recorded.",
  },
  {
    image: require('../assets/image2.png'),
    title: 'Attendance records',
    subtitle: 'See how many classes you have attended and missed in each course unit.',
  },
  {
    image: require('../assets/image3.png'),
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
    list.current?.scrollToOffset({ offset: (index + 1) * width });
    setIndex(index + 1);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <FlatList
        ref={list}
        data={slides}
        keyExtractor={(slide) => slide.title}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <Image source={item.image} style={styles.image} />
            <Text style={text.heading}>{item.title}</Text>
            <Text style={styles.subtitle}>{item.subtitle}</Text>
          </View>
        )}
      />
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
  slide: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  image: { width: '100%', flex: 1, maxHeight: 420, resizeMode: 'contain' },
  subtitle: { ...text.body, color: colors.primary, textAlign: 'center', maxWidth: 360 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 20 },
  dot: { height: 4, width: 10, borderRadius: 2, backgroundColor: 'grey' },
  dotActive: { width: 25, backgroundColor: colors.primary },
});
