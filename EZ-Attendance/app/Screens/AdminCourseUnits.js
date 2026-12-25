import { useState } from 'react';
import { Text } from 'react-native';
import { api } from '../api';
import { Button, Card, Field, LinkText, Loaded, Screen, Select } from '../components';
import { notify } from '../dialogs';
import { text } from '../theme';
import { useApi } from '../useApi';

export function AdminCourseUnits() {
  const overview = useApi('/admin');
  const [editing, setEditing] = useState(null); // the unit being changed, or null when adding
  const [name, setName] = useState('');
  const [lecturer, setLecturer] = useState(null);

  const edit = (unit) => {
    setEditing(unit);
    setName(unit?.name ?? '');
    setLecturer(unit && { id: unit.lecturerId });
  };

  const save = async () => {
    try {
      await api(editing ? `/admin/course-units/${editing.id}` : '/admin/course-units', { name, lecturerId: lecturer.id });
      edit(null);
      overview.reload();
    } catch (error) {
      notify('Could not save the course unit', error.message);
    }
  };

  return (
    <Screen>
      <Loaded
        request={overview}
        render={({ courseUnits, lecturers }) => (
          <>
            <Card>
              <Text style={text.title}>{editing ? `Change ${editing.name}` : 'Add a course unit'}</Text>
              <Field icon="book" label="Course unit name" value={name} onChangeText={setName} />
              <Select label="Lecturer" options={lecturers} value={lecturer} onChange={setLecturer} />
              <Button title={editing ? 'Save changes' : 'Add course unit'} disabled={!name.trim() || !lecturer} onPress={save} />
              {editing && <LinkText onPress={() => edit(null)}>Cancel</LinkText>}
            </Card>
            {courseUnits.map((unit) => (
              <Card key={unit.id}>
                <Text style={text.body}>{unit.name}</Text>
                <Text style={text.label}>{unit.lecturerName}</Text>
                <LinkText onPress={() => edit(unit)}>Change</LinkText>
              </Card>
            ))}
          </>
        )}
      />
    </Screen>
  );
}
