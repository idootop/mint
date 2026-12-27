import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';

import type { BuildTask } from './run-tasks';

const kJunkFiles = new Set(['.DS_Store', 'Thumbs.db', '.gitkeep']);
export const isJunk = (name: string) => kJunkFiles.has(name);

// Dokploy 会打包整个 out/，因此除了从清单中排除外，还要删除实际文件。
export const junkCleanupTask: BuildTask = {
  name: '清理系统垃圾文件',
  async run({ junk }) {
    assert.ok(junk, '清理前需要先扫描产物');
    for (const file of junk) await rm(file, { force: true });
    if (junk.length > 0) console.log(`🧹 清理系统垃圾文件 ${junk.length} 个`);
  },
};
