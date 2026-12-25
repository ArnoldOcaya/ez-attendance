import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Checkbox } from 'expo-checkbox';
import { colors, text } from './theme';

export function CheckRow({ label, detail, checked, disabled = false, onToggle }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onToggle}
      style={styles.row}
    >
      <View style={styles.label}>
        <Text style={text.body}>{label}</Text>
        {detail && <Text style={text.label}>{detail}</Text>}
      </View>
      <View pointerEvents="none">
        <Checkbox value={checked} disabled={disabled} color={checked ? colors.primary : undefined} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  label: { flex: 1 },
});
