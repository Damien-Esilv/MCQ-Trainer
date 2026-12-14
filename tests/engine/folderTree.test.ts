import { describe, expect, it } from 'vitest';
import {
  flattenFolderTree,
  getDescendantFolderIds,
  getFolderPathLabel,
} from '../../src/domain/folderTree';
import type { Folder } from '../../src/domain/models/quiz';

describe('Folder Tree Helpers', () => {
  const folders: Folder[] = [
    { id: 'f1', name: 'IA', parentId: null, createdAt: 1, updatedAt: 1 },
    { id: 'f2', name: 'Search', parentId: 'f1', createdAt: 1, updatedAt: 1 },
    { id: 'f3', name: 'A*', parentId: 'f2', createdAt: 1, updatedAt: 1 },
    { id: 'f4', name: 'Demo', parentId: null, createdAt: 1, updatedAt: 1 },
  ];

  it('flattens hierarchical folders with depths and path labels', () => {
    const flat = flattenFolderTree(folders);
    expect(flat.map((n) => [n.folder.id, n.depth, n.pathLabel])).toEqual([
      ['f4', 0, 'Demo'],
      ['f1', 0, 'IA'],
      ['f2', 1, 'IA / Search'],
      ['f3', 2, 'IA / Search / A*'],
    ]);
  });

  it('collects all descendant folder IDs recursively', () => {
    expect([...getDescendantFolderIds(folders, 'f1')].sort()).toEqual(['f1', 'f2', 'f3']);
    expect([...getDescendantFolderIds(folders, 'f2')].sort()).toEqual(['f2', 'f3']);
    expect([...getDescendantFolderIds(folders, 'f4')]).toEqual(['f4']);
  });

  it('resolves full folder path label', () => {
    expect(getFolderPathLabel(folders, 'f3')).toBe('IA / Search / A*');
    expect(getFolderPathLabel(folders, null)).toBeNull();
  });
});
