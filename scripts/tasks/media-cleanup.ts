import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';

import { mediaCache } from '@/utils/media';

import type { MediaReferences } from './collect-media';
import type { BuildTask } from './run-tasks';

// Next 会复制导入的原文件和整个 public 目录。只处理导出目录中的副本。
export async function publishMedia(
  outDir: string,
  { refs }: MediaReferences,
  cacheDir = mediaCache,
) {
  let published = 0;
  await mkdir(path.join(outDir, 'compressions'), { recursive: true });
  for (const key of refs.keys()) {
    if (!key.startsWith('compressions/')) continue;
    const target = path.join(outDir, key);
    if (!existsSync(target))
      await copyFile(path.join(cacheDir, path.basename(key)), target);
    published++;
  }

  let removed = 0;
  let bytes = 0;
  for (const prefix of ['compressions', '_next/static/media']) {
    const dir = path.join(outDir, prefix);
    if (!existsSync(dir)) continue;
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (!entry.isFile() || refs.has(`${prefix}/${entry.name}`)) continue;
      // 不碰字体、下载附件等未参与转码的文件。
      if (
        prefix === 'compressions'
          ? !/^[0-9a-f]{64}\./.test(entry.name)
          : !/\.(?:jpe?g|png|webp|avif|gif|ico|mp4|mp3|wav)$/i.test(entry.name)
      )
        continue;
      const file = path.join(dir, entry.name);
      bytes += (await stat(file)).size;
      await rm(file);
      removed++;
    }
  }
  return { published, removed, bytes };
}

export const mediaCleanupTask: BuildTask = {
  name: '发布引用的媒体并清理冗余文件',
  async run({ media }) {
    assert.ok(media, '清理前需要先收集媒体引用');
    const { published, removed, bytes } = await publishMedia('out', media);
    console.log(
      `💾 发布 ${published} 个衍生文件，清理 ${removed} 个未引用文件（${(bytes / 1e6).toFixed(2)} MB）`,
    );
  },
};
