import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Card, Empty, LinkText, Loaded, Screen } from '../components';
import { notify } from '../dialogs';
import { text } from '../theme';
import { useApi } from '../useApi';

const STATUS = { accepted: 'Accepted: excused that day', rejected: 'Rejected' };

export function Apologies() {
  const request = useApi('/apologies');

  const answer = async (apology, accepted) => {
    try {
      await api(`/apologies/${apology.id}/answer`, { accepted });
      request.reload();
    } catch (error) {
      notify('Could not save your answer', error.message);
    }
  };

  return (
    <Screen>
      <Loaded
        request={request}
        render={({ apologies }) => (apologies.length ? apologies.map((apology) => (
          <Card key={apology.id}>
            <Text style={text.title}>{apology.studentName}</Text>
            <Text style={text.label}>{apology.studentNumber} · {apology.courseUnit}{'\n'}Absent {apology.absentOn}</Text>
            <Text style={text.body}>{apology.reason}</Text>
            <View style={styles.answer}>
              <Text style={[text.label, styles.status]}>{STATUS[apology.status] ?? 'Waiting for your answer'}</Text>
              {apology.status !== 'accepted' && <LinkText onPress={() => answer(apology, true)}>Accept</LinkText>}
              {apology.status !== 'rejected' && <LinkText onPress={() => answer(apology, false)}>Reject</LinkText>}
            </View>
          </Card>
        )) : <Empty>No apologies yet.</Empty>)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  answer: { flexDirection: 'row', alignItems: 'center' },
  status: { flex: 1 },
});
