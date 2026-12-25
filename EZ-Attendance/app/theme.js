import { StyleSheet } from 'react-native';

export const colors = {
  primary: '#420475',
  background: '#DADEDF',
  accent: '#D3CCE3',
  card: '#FFFFFF',
  text: '#333333',
  muted: '#5C686C',
  present: '#2E7D32',
  absent: '#C62828',
  excused: '#8A6D00',
  warning: '#FDE7E7',
};

export const text = StyleSheet.create({
  heading: { color: colors.primary, fontWeight: 'bold', fontSize: 28, textAlign: 'center' },
  title: { color: colors.text, fontWeight: 'bold', fontSize: 20 },
  body: { color: colors.text, fontSize: 16, lineHeight: 22 },
  label: { color: colors.muted, fontSize: 14, fontWeight: '600' },
});
