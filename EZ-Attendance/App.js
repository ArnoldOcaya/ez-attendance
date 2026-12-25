import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { AuthProvider, useAuth } from './app/auth';
import { storage } from './app/storage';
import { colors } from './app/theme';
import { DrawerContent } from './app/DrawerContent';
import { Onboarding } from './app/Screens/Onboarding';
import { GetStarted } from './app/Screens/GetStarted';
import { Login } from './app/Screens/Login';
import { AccountHelp } from './app/Screens/AccountHelp';
import { ChangePassword } from './app/Screens/ChangePassword';
import { LecturerHome } from './app/Screens/LecturerHome';
import { StudentHome } from './app/Screens/StudentHome';
import { Profile } from './app/Screens/Profile';
import { Settings } from './app/Screens/Settings';
import { ForgotPassword } from './app/Screens/ForgotPassword';
import { ImportStudents } from './app/Screens/ImportStudents';
import { ClassHistory } from './app/Screens/ClassHistory';
import { AdminLecturers } from './app/Screens/AdminLecturers';
import { AdminCourseUnits } from './app/Screens/AdminCourseUnits';
import { AdminSemesters } from './app/Screens/AdminSemesters';
import { StudentList } from './app/Screens/StudentList';
import { RegisterStudent } from './app/Screens/RegisterStudent';
import { StartClass } from './app/Screens/StartClass';
import { RollCall } from './app/Screens/RollCall';
import { AttendanceRecord } from './app/Screens/AttendanceRecord';
import { MonthlySummary } from './app/Screens/MonthlySummary';
import { Apologies } from './app/Screens/Apologies';
import { ScanQR } from './app/Screens/ScanQR';
import { MyAttendance } from './app/Screens/MyAttendance';
import { SendApology } from './app/Screens/SendApology';

SplashScreen.preventAutoHideAsync().catch(() => {});

const Stack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();

const headerOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: 'black',
  headerShadowVisible: false,
};

const drawerOptions = {
  ...headerOptions,
  drawerActiveTintColor: colors.primary,
  drawerActiveBackgroundColor: colors.accent,
};

const drawerIcon = (name) => ({ color, size }) => <MaterialCommunityIcons name={name} color={color} size={size} />;

function Main() {
  const { user } = useAuth();
  return (
    <Drawer.Navigator drawerContent={(props) => <DrawerContent {...props} />} screenOptions={drawerOptions}>
      <Drawer.Screen name="Home" component={user?.role === 'lecturer' ? LecturerHome : StudentHome} options={{ title: 'EZ-Attendance', drawerLabel: 'Home', drawerIcon: drawerIcon('home-outline') }} />
      <Drawer.Screen name="Profile" component={Profile} options={{ drawerIcon: drawerIcon('account-outline') }} />
      <Drawer.Screen name="Settings" component={Settings} options={{ drawerIcon: drawerIcon('cog-outline') }} />
    </Drawer.Navigator>
  );
}

/** Which screens exist depends on who is signed in, so nobody can navigate to another role's screens. */
function screensFor(user, onboarded) {
  if (!user) {
    return (
      <>
        {!onboarded && <Stack.Screen name="Onboarding" component={Onboarding} options={{ headerShown: false }} />}
        <Stack.Screen name="GetStarted" component={GetStarted} options={{ headerShown: false }} />
        <Stack.Screen name="Login" component={Login} options={{ title: '' }} />
        <Stack.Screen name="ForgotPassword" component={ForgotPassword} options={{ title: 'Forgot password' }} />
        <Stack.Screen name="AccountHelp" component={AccountHelp} options={{ title: 'Account help' }} />
      </>
    );
  }
  if (user.mustChangePassword) {
    return <Stack.Screen name="NewPassword" component={ChangePassword} options={{ title: 'Set a new password' }} />;
  }
  return (
    <>
      <Stack.Screen name="Main" component={Main} options={{ headerShown: false }} />
      <Stack.Screen name="ChangePassword" component={ChangePassword} options={{ title: 'Change password' }} />
      {user.role === 'lecturer' ? (
        <>
          <Stack.Screen name="StudentList" component={StudentList} options={{ title: 'Students' }} />
          <Stack.Screen name="RegisterStudent" component={RegisterStudent} options={{ title: 'Register student' }} />
          <Stack.Screen name="ImportStudents" component={ImportStudents} options={{ title: 'Import a class list' }} />
          <Stack.Screen name="ClassHistory" component={ClassHistory} options={{ title: 'Past classes' }} />
          <Stack.Screen name="StartClass" component={StartClass} options={{ title: 'Class' }} />
          <Stack.Screen name="RollCall" component={RollCall} options={{ title: 'Roll call' }} />
          <Stack.Screen name="AttendanceRecord" component={AttendanceRecord} options={{ title: 'Attendance record' }} />
          <Stack.Screen name="MonthlySummary" component={MonthlySummary} options={{ title: 'Monthly summary' }} />
          <Stack.Screen name="Apologies" component={Apologies} />
          {user.isAdmin && (
            <>
              <Stack.Screen name="AdminLecturers" component={AdminLecturers} options={{ title: 'Lecturers' }} />
              <Stack.Screen name="AdminCourseUnits" component={AdminCourseUnits} options={{ title: 'Course units' }} />
              <Stack.Screen name="AdminSemesters" component={AdminSemesters} options={{ title: 'Semesters' }} />
            </>
          )}
        </>
      ) : (
        <>
          <Stack.Screen name="ScanQR" component={ScanQR} options={{ title: 'Sign attendance' }} />
          <Stack.Screen name="MyAttendance" component={MyAttendance} options={{ title: 'My attendance' }} />
          <Stack.Screen name="SendApology" component={SendApology} options={{ title: 'Send an apology' }} />
        </>
      )}
    </>
  );
}

function Root() {
  const { user, ready } = useAuth();
  const [fontsLoaded, fontError] = useFonts({ MadimiOne: require('./app/assets/fonts/MadimiOne-Regular.ttf') });
  const [onboarded, setOnboarded] = useState(null);

  useEffect(() => {
    storage.get('onboarded').then((value) => setOnboarded(value === '1'), () => setOnboarded(true));
  }, []);

  // Anyone who has signed in has seen the app; do not show the slides after they sign out.
  useEffect(() => {
    if (user) setOnboarded(true);
  }, [user]);

  const loaded = ready && onboarded !== null && (fontsLoaded || fontError);
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);
  if (!loaded) return <View />;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={headerOptions}>{screensFor(user, onboarded)}</Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <Root />
        </AuthProvider>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
