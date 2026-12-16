import {
  deleteStoredMediaByQuiz,
  listStoredMedia,
  readStoredMediaBlob,
  saveStoredMedia,
  type StoredMedia,
  type StoredMediaMeta,
} from './tauriStore';

export async function saveMediaItem(item: StoredMedia): Promise<void> {
  const buf = await item.blob.arrayBuffer();
  await saveStoredMedia(
    {
      id: item.id,
      quizId: item.quizId,
      mimeType: item.mimeType,
      filename: item.filename,
    },
    new Uint8Array(buf)
  );
}

export async function getMediaItem(id: string): Promise<StoredMedia | undefined> {
  const all = await listStoredMedia();
  const meta = all.find((item) => item.id === id);
  if (!meta) return undefined;
  return readStoredMediaBlob(meta);
}

export async function listMediaMetaByQuiz(quizId: string): Promise<StoredMediaMeta[]> {
  return listStoredMedia(quizId);
}

export async function listMediaByQuiz(quizId: string): Promise<StoredMedia[]> {
  const metas = await listStoredMedia(quizId);
  return Promise.all(metas.map((meta) => readStoredMediaBlob(meta)));
}

export async function listMediaByIds(ids: string[]): Promise<StoredMedia[]> {
  if (ids.length === 0) return [];
  const wanted = new Set(ids);
  const all = await listStoredMedia();
  const matching = all.filter((m) => wanted.has(m.id));
  return Promise.all(matching.map((meta) => readStoredMediaBlob(meta)));
}

export async function listAllMedia(): Promise<StoredMedia[]> {
  const metas = await listStoredMedia();
  return Promise.all(metas.map((meta) => readStoredMediaBlob(meta)));
}

export async function deleteMediaByQuiz(quizId: string, deleteFiles = true): Promise<void> {
  await deleteStoredMediaByQuiz(quizId, deleteFiles);
}
