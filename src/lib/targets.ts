import { openURL } from 'expo-linking';
import { Platform } from 'react-native';

// Where a shortcut goes: a display name and the URL that opens it.
export type Target = {
  label: string;
  value: string;
};

const gmailWebUrl = 'https://mail.google.com/';

export const presetTargets: Target[] = [
  { label: 'Discord', value: 'https://discord.com/app' },
  { label: 'Gmail', value: gmailWebUrl },
  { label: 'Google Calendar', value: 'https://calendar.google.com/' },
  { label: 'Instagram', value: 'https://www.instagram.com/' },
  { label: 'LinkedIn', value: 'https://www.linkedin.com/' },
  { label: 'Spotify', value: 'https://open.spotify.com/' },
  { label: 'TikTok', value: 'https://www.tiktok.com/' },
  { label: 'YouTube', value: 'https://www.youtube.com/' },
];

const appleShortcutPrefix = 'shortcuts://run-shortcut?';

// Runs the named shortcut from the Apple Shortcuts app.
export function appleShortcutTarget(name: string): Target {
  return { label: name, value: `${appleShortcutPrefix}name=${encodeURIComponent(name)}` };
}

// Returns the Apple shortcut name if this target was made by appleShortcutTarget, otherwise null.
export function appleShortcutName(target: Target | undefined) {
  if (!target?.value.startsWith(appleShortcutPrefix)) return null;
  const name = new URLSearchParams(target.value.slice(appleShortcutPrefix.length)).get('name');
  return name && target.label === name && appleShortcutTarget(name).value === target.value ? name : null;
}

// Schemes that could open this app itself, local files, or run code are never allowed.
const blockedSchemes = ['sketch-launch', 'file', 'javascript', 'data', 'intent', 'content', 'blob', 'about', 'vbscript', 'exp', 'exps'];

export function isLaunchLink(value: string) {
  const scheme = /^([a-z][a-z0-9+.-]*):\/\/\S+$/i.exec(value)?.[1].toLowerCase();
  if (!scheme) return false;
  if (scheme === 'https' || scheme === 'http') {
    try {
      const url = new URL(value);
      return !!url.hostname && !url.username && !url.password;
    } catch {
      return false;
    }
  }
  // Browsers can only follow web links; app schemes need iPhone.
  if (Platform.OS === 'web') return false;
  return !blockedSchemes.includes(scheme);
}

// On iPhone, try the Gmail app before falling back to the website.
async function openGmailApp(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    await openURL('googlegmail://');
    return true;
  } catch {
    return false;
  }
}

export async function launchTarget(target: Target) {
  if (!isLaunchLink(target.value)) throw new Error('Invalid launch link.');
  if (target.value === gmailWebUrl && await openGmailApp()) return;
  await openURL(target.value);
}
