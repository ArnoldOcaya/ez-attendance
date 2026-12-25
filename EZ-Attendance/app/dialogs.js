import { Alert, Platform } from 'react-native';

// Alert does nothing in a browser, so use the browser's own dialogs there.
export function notify(title, message) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

export function confirm(title, message, action, onConfirm) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
  } else {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, onPress: onConfirm },
    ]);
  }
}
