import { openURL } from 'expo-linking';
import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { GestureCanvas } from '../components/GestureCanvas';
import { Button, HintButton, Icon, icons, palette, Screen, SearchField, Status, styles } from '../components/ui';
import { useData, type Shortcut } from '../lib/data';
import { normalize, sampleCount, validateSample, type Template } from '../lib/recognition';
import { appleShortcutName, appleShortcutTarget, isLaunchLink, launchTarget, presetTargets, type Target } from '../lib/targets';
import type { GestureStroke } from '../types/gesture';

// The Shortcuts tab has three steps: the saved list, the details editor, and the drawing screen.
type Step = 'list' | 'details' | 'draw';
type DestinationMode = 'preset' | 'apple' | 'link';

const missingDestination: Record<DestinationMode, string> = {
  preset: 'Choose a preset app.',
  apple: 'Enter the exact name from Apple Shortcuts.',
  link: 'Enter a destination name and a valid launch URL.',
};

// Small drawing of a saved gesture.
function GesturePreview({ sample }: { sample: Template }) {
  const path = sample.map(({ x, y }, index) => `${index ? 'L' : 'M'} ${x * 30 + 24} ${y * 30 + 24}`).join(' ');
  return (
    <Svg width={48} height={48} viewBox="0 0 48 48">
      <Path d={path} stroke={palette.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

// The box beside the name field: shows "Draw" when empty, or the gesture with a pencil overlay to redraw it.
function GestureButton({ sample, onPress }: { sample?: Template; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={sample ? 'Redraw Gesture' : 'Draw Gesture'}
      accessibilityHint={`Draws the shape ${sampleCount} times`} onPress={onPress}
      style={({ pressed }) => [layout.gestureBox, !sample && layout.emptyGestureBox, pressed && styles.pressed]}>
      {sample ? <>
        <GesturePreview sample={sample} />
        <View style={layout.editOverlay}>
          <Icon d={icons.pencil} size={24} color={palette.surface} strokeWidth={2} />
        </View>
      </> : <>
        <Icon d={icons.pencil} size={24} color={palette.muted} strokeWidth={2} />
        <Text style={styles.label}>Draw</Text>
      </>}
    </Pressable>
  );
}

function PresetPicker({ selected, open, onToggle, onSelect }: {
  selected: Target | null; open: boolean; onToggle: () => void; onSelect: (target: Target) => void;
}) {
  return (
    <View style={layout.presetPicker}>
      <Pressable accessibilityRole="button"
        accessibilityLabel={selected ? `Preset App: ${selected.label}` : 'Choose a Preset App'}
        accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onToggle}
        style={({ pressed }) => [styles.button, layout.presetTrigger, pressed && styles.pressed]}>
        <Text style={styles.buttonText}>{selected?.label ?? 'Choose a Preset App'}</Text>
        <Icon d={open ? icons.chevronUp : icons.chevronDown} size={18} color={palette.ink} />
      </Pressable>
      {open && <ScrollView style={layout.presetDropdown} contentContainerStyle={layout.presetOptions} keyboardShouldPersistTaps="handled">
        {presetTargets.map((target) => (
          <Button key={target.value} label={target.label} selected={selected === target} onPress={() => onSelect(target)} />
        ))}
      </ScrollView>}
    </View>
  );
}

function AppleShortcutHelp() {
  const [visible, setVisible] = useState(false);
  const close = () => setVisible(false);

  return (
    <>
      <HintButton label="Apple Shortcuts Setup Help" alignWithTitle onPress={() => setVisible(true)} />
      <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
        <View style={styles.hintBackdrop}>
          <View style={[styles.card, layout.dialog]} accessibilityViewIsModal>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={[styles.heading, styles.headerTitle]}>Apple Shortcuts Setup</Text>
              <HintButton close label="Close Setup Help" onPress={close} />
            </View>
            <Text style={styles.body}>Create a shortcut in Apple Shortcuts, add the Open App action, and choose your app. Then enter the exact shortcut name in Sketch Launch.</Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

function DeleteDialog({ count, failed, onCancel, onConfirm }: {
  count: number; failed: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const singular = count === 1;
  return (
    <Modal visible={count > 0} transparent animationType="none" onRequestClose={onCancel}>
      <View style={styles.hintBackdrop}>
        <View style={[styles.card, layout.dialog, layout.deleteDialog]} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.heading}>{singular ? 'Delete Shortcut?' : 'Delete Shortcuts?'}</Text>
          <Text style={styles.body}>{singular
            ? 'This shortcut will be permanently deleted from your device.'
            : `These ${count} shortcuts will be permanently deleted from your device.`}</Text>
          {failed && <Status compact error message={`Could not delete the ${singular ? 'shortcut' : 'shortcuts'}. Try again or cancel.`} />}
          <View style={styles.row}>
            <Button label="Cancel" onPress={onCancel} />
            <Button label={`Delete ${count} ${singular ? 'Shortcut' : 'Shortcuts'}`} destructive onPress={onConfirm} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ShortcutTile({ shortcut, selecting, checked, onPress }: {
  shortcut: Shortcut; selecting: boolean; checked: boolean; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole={selecting ? 'checkbox' : 'button'}
      accessibilityLabel={selecting ? shortcut.name : `Edit ${shortcut.name}`}
      accessibilityState={selecting ? { checked } : undefined}
      aria-checked={selecting ? checked : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.card, layout.tile, checked && layout.selectedTile, pressed && styles.pressed]}>
      <GesturePreview sample={shortcut.samples[0]} />
      {selecting && <View style={[layout.check, checked && layout.checked]}>
        {checked && <Icon d={icons.check} size={15} color={palette.surface} strokeWidth={2} />}
      </View>}
      <Text style={styles.heading}>{shortcut.name}</Text>
      <Text style={styles.body}>{shortcut.target.label}</Text>
    </Pressable>
  );
}

export default function ShortcutsScreen() {
  const { data: { shortcuts }, update } = useData();
  const [step, setStep] = useState<Step>('list');
  const [status, setStatus] = useState('');

  // List step
  const [query, setQuery] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteIds, setDeleteIds] = useState<string[]>([]);
  const [deletionFailed, setDeletionFailed] = useState(false);

  // Details step. `editing` is null when creating a new shortcut.
  const [editing, setEditing] = useState<Shortcut | null>(null);
  const [name, setName] = useState('');
  const [mode, setMode] = useState<DestinationMode>('preset');
  const [presetApp, setPresetApp] = useState<Target | null>(null);
  const [presetOpen, setPresetOpen] = useState(false);
  const [appleName, setAppleName] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [link, setLink] = useState('');
  const [opening, setOpening] = useState(false);
  // Samples accepted from the drawing step. Empty means keep the saved gesture when editing.
  const [samples, setSamples] = useState<Template[]>([]);

  // Draw step: samples in progress, kept separate until the user taps Done.
  const [draft, setDraft] = useState<Template[]>([]);
  const [canvasKey, setCanvasKey] = useState(0);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleShortcuts = shortcuts.filter(({ name, target }) =>
    name.toLowerCase().includes(normalizedQuery) || target.label.toLowerCase().includes(normalizedQuery));
  const gesture = samples.length ? samples : editing?.samples ?? [];
  const isAppLink = !/^https?:/i.test(link.trim()) && /^[a-z][a-z0-9+.-]*:/i.test(link.trim());

  // ---- List step ----

  function returnToList() {
    endSelection();
    setQuery('');
    setDeleteIds([]);
    setStatus('');
    setStep('list');
  }

  function endSelection() {
    setSelecting(false);
    setSelectedIds([]);
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function requestDeletion(ids: string[]) {
    setDeletionFailed(false);
    setDeleteIds(ids);
  }

  function deleteShortcuts() {
    const doomed = new Set(deleteIds);
    const deleted = shortcuts.filter(({ id }) => doomed.has(id));
    if (!deleted.length) return;
    const saved = update((current) => ({ ...current, shortcuts: current.shortcuts.filter(({ id }) => !doomed.has(id)) }));
    if (!saved) {
      setDeletionFailed(true);
      return;
    }
    endSelection();
    setDeleteIds([]);
    setStatus(deleted.length === 1 ? `Deleted “${deleted[0].name}”.` : `Deleted ${deleted.length} shortcuts.`);
    setStep('list');
  }

  // ---- Details step ----

  // Opens the details step for an existing shortcut, or for a new one when passed null.
  function openEditor(shortcut: Shortcut | null) {
    const target = shortcut?.target;
    const appleShortcut = appleShortcutName(target);
    const preset = target && presetTargets.find((app) => app.value === target.value && app.label === target.label);
    setEditing(shortcut);
    setName(shortcut?.name ?? '');
    setMode(!target || preset ? 'preset' : appleShortcut && Platform.OS === 'ios' ? 'apple' : 'link');
    setPresetApp(preset ?? null);
    setPresetOpen(false);
    setAppleName(appleShortcut ?? '');
    setLinkLabel(target?.label ?? '');
    setLink(target?.value ?? '');
    setSamples([]);
    setDraft([]);
    setStatus('');
    setDeleteIds([]);
    setStep('details');
  }

  function chooseMode(next: DestinationMode) {
    setMode(next);
    setPresetOpen(false);
    setStatus('');
  }

  // The destination currently filled in, or null if it is incomplete.
  function selectedTarget(): Target | null {
    if (mode === 'preset') return presetApp;
    if (mode === 'apple') return appleName.trim() ? appleShortcutTarget(appleName.trim()) : null;
    return isLaunchLink(link.trim()) && linkLabel.trim() ? { label: linkLabel.trim(), value: link.trim() } : null;
  }

  function detailsMessage() {
    if (status) return status;
    const target = selectedTarget();
    if (!target) return gesture.length ? 'Choose a destination.' : 'Choose a destination and draw a gesture.';
    return gesture.length ? `Selected destination: ${target.label}.` : `Selected destination: ${target.label}. Tap Draw to add a gesture.`;
  }

  function save() {
    const target = selectedTarget();
    if (!target) {
      setStatus(missingDestination[mode]);
      return;
    }
    if (!gesture.length) {
      setStatus('Tap the Draw box to draw your gesture.');
      return;
    }
    const shortcut = { id: editing?.id ?? String(Date.now()), name: name.trim() || target.label, target, samples: gesture };
    const saved = update((current) => ({
      ...current,
      shortcuts: editing
        ? current.shortcuts.map((entry) => entry.id === editing.id ? shortcut : entry)
        : [...current.shortcuts, shortcut],
    }));
    if (!saved) return;
    setQuery('');
    setStatus(`Saved “${shortcut.name}” for ${target.label}.`);
    setStep('list');
  }

  // Opens the saved destination, ignoring unsaved edits, so it matches what the gesture launches.
  function openSavedDestination(target: Target) {
    setOpening(true);
    setStatus(`Opening ${target.label}…`);
    launchTarget(target)
      .then(() => setStatus(`Sent the request to open ${target.label}.`))
      .catch(() => setStatus(`Could not open ${target.label}. Check its destination, then save and try again.`))
      .finally(() => setOpening(false));
  }

  function openAppleShortcuts() {
    setStatus('Opening Apple Shortcuts…');
    openURL('shortcuts://create-shortcut')
      .then(() => setStatus('Enter the Apple shortcut name when you return.'))
      .catch(() => setStatus('Could not open Apple Shortcuts. Open it from your Home Screen and try again.'));
  }

  // ---- Draw step ----

  function openDrawing() {
    setDraft([]);
    setStatus('');
    setCanvasKey((key) => key + 1);
    setStep('draw');
  }

  function recordSample(stroke: GestureStroke | null) {
    setCanvasKey((key) => key + 1);
    const sample = stroke && normalize(stroke);
    if (!sample) {
      setStatus('Draw a longer shape in one continuous stroke.');
      return;
    }
    const otherShortcuts = shortcuts.filter((entry) => entry.id !== editing?.id);
    const problem = validateSample(sample, draft, otherShortcuts);
    if (problem) {
      setStatus(problem);
      return;
    }
    setDraft([...draft, sample]);
    setStatus('');
  }

  function restartDraft() {
    setDraft([]);
    setStatus('Samples cleared. Draw sample 1 again.');
    setCanvasKey((key) => key + 1);
  }

  function finishDrawing() {
    setSamples(draft);
    setStatus(editing ? 'New gesture ready. Tap Save to keep it.' : 'Gesture ready. Tap Create Shortcut to finish.');
    setStep('details');
  }

  const deleteDialog = (
    <DeleteDialog count={deleteIds.length} failed={deletionFailed} onCancel={() => setDeleteIds([])} onConfirm={deleteShortcuts} />
  );

  if (step === 'draw') {
    const complete = draft.length === sampleCount;
    return (
      <Screen title={name.trim() || 'Draw Gesture'} hint="samples" scroll={false} onTabPress={returnToList}
        back={{ label: 'Back to Shortcut Details', onPress: () => { setStatus(''); setStep('details'); } }}>
        <Text style={styles.body}>Draw the same shape {sampleCount} times.</Text>
        <GestureCanvas key={canvasKey} prompt={complete ? 'Samples Ready' : `Draw Sample ${draft.length + 1}`}
          disabled={complete}
          onDrawing={() => setStatus('Drawing… Lift your finger to record the sample.')}
          onComplete={recordSample} />
        <Status message={status || (complete ? 'All samples captured. Tap Done to use this gesture.'
          : `${draft.length} of ${sampleCount} samples captured.`)} />
        <View style={styles.row}>
          <Button label="Start Over" disabled={!draft.length} onPress={restartDraft} />
          <Button primary label="Done" icon={icons.check} disabled={!complete} onPress={finishDrawing} />
        </View>
      </Screen>
    );
  }

  if (step === 'details') return (
    <Screen title={editing ? 'Edit Shortcut' : 'New Shortcut'} hint="destination"
      back={{ label: 'Back to Shortcuts', onPress: returnToList }} onTabPress={returnToList}
      footer={
        <View style={layout.editorActions}>
          {editing && <>
            <Button label="Delete" accessibilityLabel="Delete Shortcut" icon={icons.trash}
              onPress={() => requestDeletion([editing.id])} />
            <Button label="Open" accessibilityLabel={`Open ${editing.target.label}`} icon={icons.open}
              disabled={opening} onPress={() => openSavedDestination(editing.target)} />
          </>}
          <Button label={editing ? 'Save' : 'Create Shortcut'} accessibilityLabel={editing ? 'Save Changes' : undefined}
            icon={icons.check} primary onPress={save} />
        </View>
      }>
      <View style={layout.gestureRow}>
        <GestureButton sample={gesture[0]} onPress={openDrawing} />
        <View style={layout.nameField}>
          <Text style={[styles.label, layout.nameLabel]}>Gesture Name (Optional)</Text>
          <TextInput style={styles.input} accessibilityLabel="Gesture Name" value={name} onChangeText={setName}
            placeholder="Example: Letter C" maxLength={40} />
        </View>
      </View>

      <Text style={styles.heading}>Destination</Text>
      <View style={layout.modeRow}>
        <Button label="Presets" accessibilityLabel="Preset Apps" icon={icons.apps} style={layout.modeOption}
          selected={mode === 'preset'} onPress={() => chooseMode('preset')} />
        {Platform.OS === 'ios' && <Button label="Apple" accessibilityLabel="Apple Shortcuts" icon={icons.appleShortcuts}
          style={layout.modeOption} selected={mode === 'apple'} onPress={() => chooseMode('apple')} />}
        <Button label="Link" accessibilityLabel="Custom Link" icon={icons.link} style={layout.modeOption}
          selected={mode === 'link'} onPress={() => chooseMode('link')} />
      </View>

      {mode === 'preset' && <PresetPicker selected={presetApp} open={presetOpen}
        onToggle={() => setPresetOpen((open) => !open)}
        onSelect={(target) => { setPresetApp(target); setPresetOpen(false); setStatus(''); }} />}

      {mode === 'apple' && <>
        <TextInput style={styles.input} accessibilityLabel="Apple Shortcut Name" placeholder="Apple Shortcut Name"
          value={appleName} onChangeText={setAppleName} autoCorrect={false} />
        <View style={styles.row}>
          <Button label="Create in Apple Shortcuts" icon={icons.appleShortcuts} onPress={openAppleShortcuts} />
          <AppleShortcutHelp />
        </View>
      </>}

      {mode === 'link' && <>
        <TextInput style={styles.input} accessibilityLabel="Destination Name" value={linkLabel} onChangeText={setLinkLabel}
          placeholder="Destination Name" maxLength={60} />
        <TextInput style={styles.input} accessibilityLabel="Launch URL" value={link} onChangeText={setLink}
          placeholder={Platform.OS === 'web' ? 'https://example.com' : 'https:// or app-scheme://'}
          autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      </>}

      {(mode !== 'apple' || status !== '') && <View style={layout.feedback}>
        <Status compact message={detailsMessage()} />
        {mode === 'preset' && <Text style={styles.body}>If the app isn’t installed, the website may open in your browser instead.</Text>}
        {mode === 'link' && <Text style={styles.body}>{isAppLink
          ? 'An app-specific link only works if an app that can open it is installed.'
          : 'If the app isn’t installed, the web link may open in your browser instead.'}</Text>}
      </View>}
      {deleteDialog}
    </Screen>
  );

  return (
    <Screen title="Shortcuts" hint="shortcuts" onTabPress={returnToList} footer={
      <View style={layout.footer}>
        {selecting ? (
          <View style={layout.deleteIsland}>
            <Status compact style={layout.selectionCount} message={`${selectedIds.length} selected`} />
            <Pressable accessibilityRole="button" accessibilityLabel="Delete Selected" hitSlop={{ left: 8, right: 8 }}
              accessibilityState={{ disabled: !selectedIds.length }} disabled={!selectedIds.length}
              onPress={() => requestDeletion(selectedIds)}
              style={({ pressed }) => [layout.trash, !selectedIds.length && styles.disabled, pressed && styles.pressed]}>
              <Icon d={icons.trash} color={palette.destructive} />
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Add Shortcut" onPress={() => openEditor(null)}
            style={({ pressed }) => [layout.add, pressed && styles.pressed]}>
            <Icon d={icons.add} size={26} color={palette.surface} />
          </Pressable>
        )}
      </View>
    }>
      <View style={layout.listActions}>
        <View style={layout.search}><SearchField label="Search Shortcuts" value={query} onChangeText={setQuery} /></View>
        {selecting ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Done" onPress={endSelection}
            style={({ pressed }) => [styles.button, layout.done, pressed && styles.pressed]}>
            <Icon d={icons.check} size={21} strokeWidth={2} />
          </Pressable>
        ) : shortcuts.length > 0 && <Button label="Select" onPress={() => { setStatus(''); setSelecting(true); }} />}
      </View>
      {status !== '' && <Status compact message={status} />}
      {!shortcuts.length && <Text style={styles.body}>Tap + to choose an app or link and teach it a gesture.</Text>}
      {shortcuts.length > 0 && !visibleShortcuts.length && <Status compact message="No matching shortcuts. Try a different name." />}
      <View style={layout.grid}>
        {visibleShortcuts.map((shortcut) => (
          <ShortcutTile key={shortcut.id} shortcut={shortcut} selecting={selecting} checked={selectedIds.includes(shortcut.id)}
            onPress={() => selecting ? toggleSelected(shortcut.id) : openEditor(shortcut)} />
        ))}
      </View>
      {deleteDialog}
    </Screen>
  );
}

const layout = StyleSheet.create({
  // List step
  listActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1 },
  done: { width: 44, paddingHorizontal: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  tile: { width: '48%', minHeight: 118 },
  selectedTile: { borderColor: palette.accent, backgroundColor: palette.pale },
  check: {
    position: 'absolute', top: 12, right: 12, width: 22, height: 22, borderRadius: 11,
    borderWidth: 1, borderColor: palette.accent, justifyContent: 'center', alignItems: 'center',
  },
  checked: { backgroundColor: palette.accent },
  footer: { alignItems: 'center', paddingTop: 4, paddingBottom: 18, gap: 6 },
  add: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.accent },
  deleteIsland: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 4, paddingHorizontal: 14,
    borderRadius: 28, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.line,
  },
  selectionCount: { lineHeight: 22 },
  trash: { width: 28, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },

  // Details step
  editorActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 14, paddingTop: 6 },
  gestureRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  gestureBox: {
    width: 72, alignItems: 'center', justifyContent: 'center', gap: 2,
    borderRadius: 5, borderColor: palette.line, borderWidth: 1, overflow: 'hidden',
  },
  emptyGestureBox: { borderStyle: 'dashed', backgroundColor: palette.pale },
  editOverlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#6E6E6E99',
  },
  nameField: { flex: 1, gap: 5 },
  nameLabel: { lineHeight: 19 },
  modeRow: { flexDirection: 'row', alignItems: 'stretch', gap: 4 },
  modeOption: { flexShrink: 1, minWidth: 0, paddingHorizontal: 9, gap: 4 },
  presetPicker: { gap: 7 },
  presetTrigger: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: palette.surface },
  presetDropdown: { maxHeight: 186, flexGrow: 0, borderWidth: 1, borderColor: palette.line, borderRadius: 5 },
  presetOptions: { gap: 5, padding: 5 },
  feedback: { gap: 5 },

  // Dialogs
  dialog: { width: '100%', maxWidth: 420 },
  deleteDialog: { gap: 12 },
});
