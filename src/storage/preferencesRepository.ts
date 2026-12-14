import { getDb } from './db';

export async function getPreference<T>(key: string): Promise<T | undefined> {
  const db = await getDb();
  const record = await db.get('preferences', key);
  return record ? (record.value as T) : undefined;
}

export async function setPreference<T>(key: string, value: T): Promise<void> {
  const db = await getDb();
  await db.put('preferences', { key, value });
}

export async function listAllPreferences(): Promise<Record<string, unknown>> {
  const db = await getDb();
  const items = await db.getAll('preferences');
  const out: Record<string, unknown> = {};
  for (const item of items) {
    out[item.key] = item.value;
  }
  return out;
}
