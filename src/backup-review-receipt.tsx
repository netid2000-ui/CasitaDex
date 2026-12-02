import React from 'react';
import { View } from 'react-native';
import { Copy, Button } from './ui';

export interface BackupReviewReceiptProps {
  source: string;
  memoryCount: number;
  savedPhotoCount: number;
  draftPhotoCount: number;
  hasDraft: boolean;
  standaloneReminderCount: number | null;
  busy: boolean;
  onDone: () => void;
  onContinue: () => void;
}

export function BackupReviewReceipt({
  source,
  memoryCount,
  savedPhotoCount,
  draftPhotoCount,
  hasDraft,
  standaloneReminderCount,
  busy,
  onDone,
  onContinue,
}: BackupReviewReceiptProps) {
  return (
    <View style={{ padding: 16, gap: 12 }}>
      <Copy kind="section" accessibilityRole="header">
        Backup check complete
      </Copy>

      <Copy kind="body">
        File checked. Your current data has not been changed.
      </Copy>

      <View style={{ gap: 6 }}>
        <Copy kind="small">Archive type: {source}</Copy>
        <Copy kind="small">Memories found: {memoryCount}</Copy>
        <Copy kind="small">Saved photos: {savedPhotoCount}</Copy>
        <Copy kind="small">
          {hasDraft ? `Unfinished draft: ${draftPhotoCount} photos` : 'No unfinished draft'}
        </Copy>
        <Copy kind="small">
          {standaloneReminderCount !== null
            ? `Standalone reminders: ${standaloneReminderCount}`
            : 'Current standalone reminders stay unchanged.'}
        </Copy>
      </View>

      <Copy kind="small">
        This check does not verify backup owner identity or guarantee successful
        restore. Always maintain a safe second copy of important data.
      </Copy>

      <View style={{ gap: 8, marginTop: 8 }}>
        <Button
          label="Done checking"
          onPress={onDone}
          disabled={busy}
          primary={true}
        />
        <Button
          label="Continue to restore"
          onPress={onContinue}
          disabled={busy}
          primary={false}
          disclosure={true}
        />
      </View>
    </View>
  );
}
