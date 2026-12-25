import { StyleSheet, Text, View } from 'react-native';
import { DrawerContentScrollView, DrawerItem, DrawerItemList } from '@react-navigation/drawer';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from './auth';
import { confirmSignOut } from './Screens/Settings';
import { colors, text } from './theme';

export function DrawerContent(props) {
  const { user, signOut } = useAuth();
  if (!user) return null; // briefly, while signing out
  return (
    <DrawerContentScrollView {...props} style={{ backgroundColor: colors.background }}>
      <View style={styles.user}>
        <MaterialCommunityIcons name="account-circle" size={90} color="black" />
        <Text style={text.title}>{user.name}</Text>
        <Text style={text.label}>{user.studentNumber ?? user.email}</Text>
      </View>
      <DrawerItemList {...props} />
      <DrawerItem
        label="Sign out"
        icon={({ color, size }) => <MaterialCommunityIcons name="logout" color={color} size={size} />}
        onPress={() => confirmSignOut(signOut)}
      />
    </DrawerContentScrollView>
  );
}

const styles = StyleSheet.create({
  user: { alignItems: 'center', gap: 4, paddingVertical: 20 },
});
