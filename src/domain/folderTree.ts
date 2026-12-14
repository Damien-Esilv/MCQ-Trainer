import type { Folder } from './models/quiz';

export interface FolderTreeNode {
  folder: Folder;
  depth: number;
  pathLabel: string;
}

export function getDescendantFolderIds(
  folders: readonly Folder[],
  rootFolderId: string
): Set<string> {
  const result = new Set<string>([rootFolderId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of folders) {
      if (f.parentId && result.has(f.parentId) && !result.has(f.id)) {
        result.add(f.id);
        added = true;
      }
    }
  }
  return result;
}

export function flattenFolderTree(folders: readonly Folder[]): FolderTreeNode[] {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const childrenMap = new Map<string | null, Folder[]>();

  for (const f of folders) {
    const parent = f.parentId && byId.has(f.parentId) && f.parentId !== f.id ? f.parentId : null;
    const list = childrenMap.get(parent) ?? [];
    list.push(f);
    childrenMap.set(parent, list);
  }

  for (const list of childrenMap.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  const out: FolderTreeNode[] = [];
  const visited = new Set<string>();

  const walk = (parentId: string | null, depth: number, prefix: string) => {
    const list = childrenMap.get(parentId) ?? [];
    for (const folder of list) {
      if (visited.has(folder.id)) continue;
      visited.add(folder.id);
      const pathLabel = prefix ? `${prefix} / ${folder.name}` : folder.name;
      out.push({ folder, depth, pathLabel });
      walk(folder.id, depth + 1, pathLabel);
    }
  };

  walk(null, 0, '');
  return out;
}

export function getFolderPathLabel(
  folders: readonly Folder[],
  folderId: string | null
): string | null {
  if (!folderId) return null;
  const flat = flattenFolderTree(folders);
  return flat.find((n) => n.folder.id === folderId)?.pathLabel ?? null;
}
