import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const cell = (value) => {
  // A leading = + - @ would make a spreadsheet run the text as a formula.
  const safe = String(value).replace(/^[=+\-@\t\r]/, "'$&");
  return `"${safe.replaceAll('"', '""')}"`;
};

/** Saves rows as a CSV file, then opens the share sheet, or downloads it in a browser. */
export async function shareCsv(title, rows) {
  const name = `${title.replace(/[^\w -]/g, '')}.csv`;
  const csv = `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}`; // the BOM makes Excel read UTF-8

  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = name;
    link.click();
    URL.revokeObjectURL(link.href);
    return;
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(csv);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: title });
}
