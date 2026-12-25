import { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { FontAwesome, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, text } from './theme';
import { useApi } from './useApi';

/** Scrolling page. Use `inset` on screens with no header. */
export function Screen({ children, inset = false }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: 16 + (inset ? insets.top : 0), paddingBottom: 24 + insets.bottom }]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Logo() {
  return <Image style={styles.logo} source={require('./assets/icon.png')} accessibilityLabel="EZ-Attendance" />;
}

/** Shows a spinner while `onPress` runs, and ignores further taps until it is done. */
export function Button({ title, onPress, secondary = false, disabled = false }) {
  const [busy, setBusy] = useState(false);
  const press = async () => {
    setBusy(true);
    try {
      await onPress();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable
      accessibilityRole="button"
      disabled={busy || disabled}
      onPress={press}
      style={({ pressed }) => [styles.button, secondary && styles.buttonSecondary, (pressed || disabled) && styles.dimmed]}
    >
      {busy
        ? <ActivityIndicator color={secondary ? colors.primary : 'white'} />
        : <Text style={[styles.buttonText, secondary && { color: colors.primary }]}>{title}</Text>}
    </Pressable>
  );
}

export function LinkText({ children, onPress }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.link}>
      <Text style={styles.linkText}>{children}</Text>
    </Pressable>
  );
}

export function Field({ icon, label, secureTextEntry = false, ...input }) {
  const [hidden, setHidden] = useState(secureTextEntry);
  return (
    <View style={styles.field}>
      <FontAwesome name={icon} color={colors.primary} size={20} style={styles.fieldIcon} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.muted}
        style={styles.input}
        secureTextEntry={hidden}
        {...input}
      />
      {secureTextEntry && (
        <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'} hitSlop={10} onPress={() => setHidden(!hidden)}>
          <FontAwesome name={hidden ? 'eye' : 'eye-slash'} color={colors.muted} size={20} />
        </Pressable>
      )}
    </View>
  );
}

export function MenuRow({ icon, title, onPress }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && styles.dimmed]}>
      <View style={styles.menuIcon}>
        <MaterialCommunityIcons name={icon} size={24} color="black" />
      </View>
      <Text style={styles.menuText}>{title}</Text>
      <MaterialCommunityIcons name="chevron-right" size={24} color="black" />
    </Pressable>
  );
}

export function Loading() {
  return <ActivityIndicator size="large" color={colors.primary} style={styles.loading} />;
}

export function Empty({ children }) {
  return <Text style={styles.empty}>{children}</Text>;
}

/** Spinner or error with a retry button, until `render(data)` can be shown. */
export function Loaded({ request, render }) {
  if (request.error) {
    return (
      <View>
        <Empty>{request.error}</Empty>
        <Button title="Try again" secondary onPress={request.reload} />
      </View>
    );
  }
  return request.data ? render(request.data) : <Loading />;
}

/** A notice at the top of a screen. */
export function Banner({ children, warning = false }) {
  return (
    <View style={[styles.banner, warning && { backgroundColor: colors.warning }]}>
      <MaterialCommunityIcons name={warning ? 'alert-circle-outline' : 'information-outline'} size={24} color={warning ? colors.absent : colors.primary} />
      <Text style={[text.body, styles.bannerText]}>{children}</Text>
    </View>
  );
}

/** Drop-down. `options` are objects with an id and a name; onChange gets one of them, or null. */
export function Select({ label, options, value, onChange, optional = true }) {
  return (
    <View style={styles.pickerBox}>
      <Picker
        accessibilityLabel={label}
        style={styles.picker}
        selectedValue={value?.id ?? ''}
        onValueChange={(id) => onChange(options.find((option) => String(option.id) === String(id)) ?? null)}
      >
        {optional && <Picker.Item label={`Select ${label.toLowerCase()}`} value="" />}
        {options.map((option) => <Picker.Item key={option.id} label={option.name} value={option.id} />)}
      </Picker>
    </View>
  );
}

/** Drop-down of the signed-in user's course units. Calls onChange with the unit, or null. */
export function CourseUnitPicker({ value, onChange }) {
  const request = useApi('/course-units');
  return (
    <Loaded
      request={request}
      render={({ courseUnits }) => (courseUnits.length === 0
        ? <Empty>You have no course units this semester.</Empty>
        : <Select label="Course unit" options={courseUnits} value={value} onChange={onChange} />)}
    />
  );
}

/** Chooses a semester, starting on the current one. `semester` is null until the list has loaded. */
export function useSemester() {
  const request = useApi('/semesters');
  const [chosen, setChosen] = useState(null);
  const semesters = request.data?.semesters ?? [];
  const semester = chosen ?? semesters.find((s) => s.current) ?? semesters[0] ?? null;
  const picker = (
    <Loaded
      request={request}
      render={() => (semester
        ? <Select label="Semester" options={semesters} value={semester} onChange={setChosen} optional={false} />
        : <Empty>No semesters yet. An administrator needs to add one.</Empty>)}
    />
  );
  return { semester, picker };
}

/** `columns` is [{ title, flex }], `rows` is [{ id, cells, low }], where low ones are highlighted. */
export function Table({ columns, rows }) {
  const line = (cells, style, textStyle, key) => (
    <View key={key} style={[styles.tableRow, style]}>
      {cells.map((cell, i) => (
        <Text key={columns[i].title} style={[styles.cell, textStyle, { flex: columns[i].flex, textAlign: i === 0 ? 'left' : 'center' }]}>{cell}</Text>
      ))}
    </View>
  );
  return (
    <View>
      {line(columns.map((column) => column.title), styles.tableHead, styles.tableHeadText, 'head')}
      {rows.map(({ id, cells, low }) => line(cells, low && styles.tableLow, null, id))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: 16, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 20, gap: 12 },
  logo: { width: 150, height: 150, borderRadius: 24, alignSelf: 'center', marginVertical: 16 },
  button: { width: '80%', minHeight: 54, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderRadius: 50, padding: 14 },
  buttonSecondary: { backgroundColor: 'white', borderWidth: 1, borderColor: colors.primary },
  buttonText: { fontSize: 18, fontWeight: 'bold', color: 'white', textAlign: 'center' },
  dimmed: { opacity: 0.6 },
  link: { padding: 10, alignSelf: 'center' },
  linkText: { fontSize: 14, fontWeight: 'bold', color: colors.muted, textAlign: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 18, borderWidth: 1, borderColor: colors.primary, borderRadius: 50 },
  fieldIcon: { width: 32 },
  input: { flex: 1, minHeight: 48, fontSize: 16, color: colors.text },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.accent, borderRadius: 8, padding: 10 },
  menuIcon: { width: 45, height: 45, borderRadius: 8, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' },
  menuText: { flex: 1, fontSize: 16, fontWeight: '600', color: 'black' },
  loading: { marginVertical: 32 },
  empty: { ...text.body, color: colors.muted, textAlign: 'center', marginVertical: 20 },
  pickerBox: { backgroundColor: 'white', borderRadius: 10, overflow: 'hidden' },
  picker: { minHeight: 54, width: '100%', color: colors.text, backgroundColor: 'white' },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  tableHead: { backgroundColor: colors.accent, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  tableLow: { backgroundColor: colors.warning },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.accent, borderRadius: 12, padding: 14 },
  bannerText: { flex: 1 },
  tableHeadText: { fontWeight: 'bold', fontSize: 13 },
  cell: { fontSize: 14, color: colors.text, paddingHorizontal: 2 },
});
