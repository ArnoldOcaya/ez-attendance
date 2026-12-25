import { useState } from 'react';
import { Platform, Text } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { api } from '../api';
import { readClassList } from '../classList';
import { Banner, Button, Card, CourseUnitPicker, Screen } from '../components';
import { notify } from '../dialogs';
import { shareCsv } from '../shareCsv';
import { text } from '../theme';

const BATCH = 50; // the most the server takes at once

async function chooseFile() {
  // Phones disagree about the type of CSV files, so allow anything and check the contents instead.
  const { canceled, assets } = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (canceled) return null;
  const [asset] = assets;
  const bytes = Platform.OS === 'web' ? new Uint8Array(await asset.file.arrayBuffer()) : await new File(asset.uri).bytes();
  return { name: asset.name, students: readClassList(bytes) };
}

export function ImportStudents({ route }) {
  const [unit, setUnit] = useState(route.params?.unit ?? null);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState([]);

  const choose = async () => {
    try {
      const chosen = await chooseFile();
      if (!chosen) return;
      if (chosen.students.length === 0) throw new Error('There are no students under the heading row.');
      setFile(chosen);
      setResults([]);
    } catch (error) {
      notify('Could not read that file', error.message);
    }
  };

  const upload = async () => {
    const all = [];
    try {
      for (let i = 0; i < file.students.length; i += BATCH) {
        setProgress(`Adding ${i + 1} to ${Math.min(i + BATCH, file.students.length)} of ${file.students.length}…`);
        const batch = file.students.slice(i, i + BATCH);
        const data = await api(`/course-units/${unit.id}/students/import`, { students: batch });
        all.push(...data.results.map((result, n) => ({ ...result, source: batch[n] })));
      }
      setFile(null);
    } catch (error) {
      notify('Import stopped', `${error.message}\n\n${all.length} students were done. Importing the same file again is safe.`);
    } finally {
      setProgress(null);
      setResults(all); // always keep these: they hold passwords that cannot be shown again
    }
  };

  const created = results.filter((r) => r.temporaryPassword);
  const failed = results.filter((r) => r.error);

  const sharePasswords = async () => {
    try {
      await shareCsv(`${unit.name} temporary passwords`, [
        ['Name', 'Student number', 'Temporary password'],
        ...created.map((r) => [r.student.name, r.student.studentNumber, r.temporaryPassword]),
      ]);
    } catch {
      notify('Could not share the passwords', 'Please try again before leaving this screen.');
    }
  };

  return (
    <Screen>
      <CourseUnitPicker value={unit} onChange={(next) => { setUnit(next); setResults([]); }} />
      <Card>
        <Text style={text.body}>Choose an Excel (.xlsx) or CSV file with a heading row containing Name, Student number and Email.</Text>
        {file && <Text style={text.title}>{file.name}: {file.students.length} students</Text>}
        {file?.students.slice(0, 3).map((s, i) => <Text key={i} style={text.label}>{s.name} · {s.studentNumber} · {s.email}</Text>)}
      </Card>
      <Button title={file ? 'Choose another file' : 'Choose file'} secondary={Boolean(file)} disabled={Boolean(progress)} onPress={choose} />
      {file && <Button title={`Add ${file.students.length} students`} disabled={!unit} onPress={upload} />}
      {progress && <Banner>{progress}</Banner>}
      {results.length > 0 && (
        <Card>
          <Text style={text.title}>Import finished</Text>
          <Text style={text.body}>{created.length} new accounts{'\n'}{results.length - created.length - failed.length} already had an account and were added{'\n'}{failed.length} not added</Text>
          {failed.map((r, i) => <Text key={i} style={text.label}>{r.source.name || r.source.studentNumber || r.source.email}: {r.error}</Text>)}
        </Card>
      )}
      {created.length > 0 && (
        <>
          <Banner warning>Save the temporary passwords now. They cannot be shown again after you leave this screen.</Banner>
          <Button title="Share passwords (CSV)" onPress={sharePasswords} />
        </>
      )}
    </Screen>
  );
}
