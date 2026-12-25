import { Text } from 'react-native';
import { useAuth } from '../auth';
import { Card, MenuRow, Screen } from '../components';
import { text } from '../theme';

export function LecturerHome({ navigation }) {
  const { user } = useAuth();
  return (
    <Screen>
      <Card>
        <MenuRow icon="qrcode" title="Start a class" onPress={() => navigation.navigate('StartClass')} />
        <MenuRow icon="account-group" title="Students" onPress={() => navigation.navigate('StudentList')} />
        <MenuRow icon="account-plus" title="Register student" onPress={() => navigation.navigate('RegisterStudent')} />
      </Card>
      <Card>
        <MenuRow icon="history" title="Past classes" onPress={() => navigation.navigate('ClassHistory')} />
        <MenuRow icon="clipboard-list-outline" title="Attendance record" onPress={() => navigation.navigate('AttendanceRecord')} />
        <MenuRow icon="calendar-month" title="Monthly summary" onPress={() => navigation.navigate('MonthlySummary')} />
        <MenuRow icon="message-text-outline" title="Apologies" onPress={() => navigation.navigate('Apologies')} />
      </Card>
      {user?.isAdmin && (
        <Card>
          <Text style={text.title}>Administration</Text>
          <MenuRow icon="human-male-board" title="Lecturers" onPress={() => navigation.navigate('AdminLecturers')} />
          <MenuRow icon="book-open-variant" title="Course units" onPress={() => navigation.navigate('AdminCourseUnits')} />
          <MenuRow icon="calendar-range" title="Semesters" onPress={() => navigation.navigate('AdminSemesters')} />
        </Card>
      )}
    </Screen>
  );
}
