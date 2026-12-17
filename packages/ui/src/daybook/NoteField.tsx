import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors } from '../../tokens';
import { cn } from '../primitives/typography';
import { useDaybook } from '../store';

export interface NoteRowProps {
  /** Her own words, always rendered as literal text (never through renderCopy). */
  text: string;
  /** Today's note can be edited; an earlier day's cannot. */
  onEdit?: () => void;
}

/** A saved note as a row in the answers card or the chart's details (D1). */
export function NoteRow({ text, onEdit }: NoteRowProps) {
  return (
    <View className="flex-row items-baseline gap-3 py-[9px]">
      <Text className="font-sans text-[13px] text-mut">Note</Text>
      <Text className="flex-1 text-right font-sans text-[13px] text-ink">{text}</Text>
      {onEdit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit your note"
          onPress={onEdit}
          hitSlop={8}
          className="min-h-11 justify-center"
        >
          <Text className="font-sans-bold text-[11px] text-clay-deep">edit</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Today's free-text note, a secondary action under today's answers (D1): a
 * quiet link, then the inline input (moved out of the old noted step), then
 * the saved note as a row with `edit`. The draft is local; only `note it`
 * (or Enter) reaches the store, via setNote. Saving an empty draft over a
 * saved note deletes it (setNote('')); with no saved note, an empty draft
 * can't be saved.
 */
export function NoteField() {
  const note = useDaybook((s) => s.answers[s.day]?.note);
  const setNote = useDaybook((s) => s.setNote);
  const [draft, setDraft] = useState<string | null>(null); // null = input closed

  const close = () => setDraft(null);
  const canSave = draft !== null && (draft.trim().length > 0 || !!note);
  const save = () => {
    if (!canSave) return;
    setNote(draft);
    close();
  };

  if (draft !== null) {
    return (
      <View className="flex-row items-center gap-2 py-2">
        <TextInput
          autoFocus
          accessibilityLabel="Your note"
          placeholder="A few words is plenty"
          // placeholderTextColor is a color prop; className can't reach it.
          placeholderTextColor={colors['mut-soft']}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={save}
          returnKeyType="done"
          className="flex-1 rounded-full border border-line bg-card px-3.5 py-[9px] font-sans text-[13px] text-ink"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="note it"
          accessibilityState={{ disabled: !canSave }}
          disabled={!canSave}
          onPress={save}
          hitSlop={8}
        >
          <Text className={cn('font-sans-semibold text-[12.5px]', canSave ? 'text-clay-deep' : 'text-mut-soft')}>
            note it
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel the note" onPress={close} hitSlop={8}>
          <Text className="font-sans text-[12.5px] text-mut">back</Text>
        </Pressable>
      </View>
    );
  }

  if (note) return <NoteRow text={note} onEdit={() => setDraft(note)} />;

  return (
    <Pressable accessibilityRole="button" onPress={() => setDraft('')} className="min-h-[44px] justify-center self-start">
      <Text className="font-sans text-[12.5px] text-mut">Anything else today? Add a note</Text>
    </Pressable>
  );
}
