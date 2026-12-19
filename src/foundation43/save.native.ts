import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as files from 'expo-file-system/legacy';
import { requireNativeCapacity } from '../storage-space.native';

export async function saveInventory(csv: string): Promise<string> {
  const bytes = new TextEncoder().encode(csv);
  await requireNativeCapacity(bytes.length * 2 + 4_000_000);
  const name = 'CasitaDex-inventory-' + Date.now() + '.csv';
  if (Platform.OS === 'ios') {
    const sharing = await import('expo-sharing');
    if (!await sharing.isAvailableAsync()) throw Error('File sharing is unavailable. No report created.');
    const file = new File(Paths.cache, name);
    file.create();
    try {
      file.write(bytes);
      const actual = await file.bytes();
      if (actual.length !== bytes.length || !actual.every((byte, index) => byte === bytes[index])) {
        throw Error('Could not verify the inventory CSV. Nothing was shared.');
      }
      await sharing.shareAsync(file.uri, {
        mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Save inventory CSV',
      });
      return 'Share sheet closed. Check your destination for the report.';
    } finally {
      if (file.exists) file.delete();
    }
  }
  if (Platform.OS !== 'android') throw Error('Use the iPhone or Android app for CSV exports.');
  const saf = files.StorageAccessFramework;
  const permission = await saf.requestDirectoryPermissionsAsync();
  if (!permission.granted) return 'Inventory export canceled.';
  const uri = await saf.createFileAsync(permission.directoryUri, name, 'text/csv');
  try {
    await files.writeAsStringAsync(uri, csv);
    const text = await files.readAsStringAsync(uri);
    // Some providers consume the initial UTF-8 byte-order mark on text reads.
    if (text !== csv && '\ufeff' + text !== csv) throw Error('Inventory CSV verification failed.');
    return 'Inventory CSV saved and verified.';
  } catch (error) {
    await files.deleteAsync(uri, { idempotent: true });
    throw error;
  }
}
