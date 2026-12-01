import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export interface PickedIcsFile {
  readonly name: string;
  readonly content: string;
}

export async function pickIcsDocument(): Promise<PickedIcsFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['text/calendar', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }
  const asset = result.assets[0];
  let content: string;
  if (Platform.OS === 'web') {
    const resp = await fetch(asset.uri);
    content = await resp.text();
  } else {
    const file = new File(asset.uri);
    content = await file.text();
  }
  return {
    name: asset.name ?? 'kalender.ics',
    content,
  };
}

export function downloadIcsOnWeb(
  content: string,
  fileName = 'waktutugas-jadwal.ics',
): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return false;
  }
  try {
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export async function shareIcsFile(
  content: string,
  fileName = 'waktutugas-jadwal.ics',
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    const available = await Sharing.isAvailableAsync();
    if (!available) return false;
    const file = new File(Paths.cache, fileName);
    file.create({ overwrite: true });
    file.write(content);
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/calendar',
      dialogTitle: 'Ekspor jadwal belajar (.ics)',
      UTI: 'public.calendar-event',
    });
    return true;
  } catch {
    return false;
  }
}
