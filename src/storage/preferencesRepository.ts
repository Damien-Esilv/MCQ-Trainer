import { readCollection, writeCollection } from './tauriStore';

export async function getPreference<T>(key: string): Promise<T | undefined> {
  const prefs = await readCollection<Record<string, unknown>>('preferences');
  return key in prefs ? (prefs[key] as T) : undefined;
}

export async function setPreference<T>(key: string, value: T): Promise<void> {
  const prefs = await readCollection<Record<string, unknown>>('preferences');
  prefs[key] = value;
  await writeCollection('preferences', prefs);
}

export async function listAllPreferences(): Promise<Record<string, unknown>> {
  return readCollection<Record<string, unknown>>('preferences');
}
