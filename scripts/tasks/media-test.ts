import assert from 'node:assert/strict';
import { open } from 'node:fs/promises';
import path from 'node:path';

import { readMediaAssessment } from '@/utils/media';
import {
  audioPolicy,
  qualityPolicy,
  shouldAddAvif,
  videoPolicy,
} from '@/utils/media-policy';

import type { BuildContext, BuildTask } from './run-tasks';

// 只读 MP4 顶层 box 的头部，按长度跳过内容，避免误匹配视频数据中的同名字符串。
export async function hasFastStart(file: string) {
  await using handle = await open(file, 'r');
  const header = Buffer.alloc(16);
  let offset = 0;
  let foundMoov = false;
  while (true) {
    const { bytesRead } = await handle.read(header, 0, header.length, offset);
    if (bytesRead < 8) return false;
    const type = header.toString('ascii', 4, 8);
    if (type === 'mdat') return foundMoov;
    if (type === 'moov') foundMoov = true;
    let size = header.readUInt32BE(0);
    if (size === 1) {
      if (bytesRead < 16) return false;
      size = Number(header.readBigUInt64BE(8));
      if (size < 16) return false;
    }
    if (size < 8 || !Number.isSafeInteger(offset + size)) return false;
    offset += size;
  }
}

// 清单刚刚根据最终文件计算了 SHA-256，直接核对文件名和对应的质量记录。
async function checkPublishedMedia(file: string, digest: string) {
  const { base: name, ext, name: hash } = path.parse(file);
  assert.equal(digest, `sha256:${hash}`, `媒体内容与文件名不匹配 ${file}`);
  const record = await readMediaAssessment(name);
  assert.ok(record && typeof record === 'object', `无效的媒体质量缓存 ${name}`);

  if (ext === '.mp3') {
    assert.ok(
      'siSdr' in record &&
        record.bitrate > 0 &&
        Number.isFinite(record.siSdr) &&
        record.siSdr >= audioPolicy.minimumSiSdr,
      `音频质量未达标 ${name}`,
    );
  } else if (ext === '.mp4') {
    assert.ok(
      await hasFastStart(path.join('out', file)),
      `MP4 索引未前移 ${name}`,
    );
    if ('remux' in record && record.remux === true) return;
    assert.ok(
      'mean' in record &&
        Number.isFinite(record.mean) &&
        Number.isFinite(record.p05) &&
        record.mean >= videoPolicy.minimumMean &&
        record.mean <= 1 &&
        record.p05 >= videoPolicy.minimumP05 &&
        record.p05 <= 1,
      `视频质量未达标 ${name}`,
    );
  } else {
    assert.match(ext, /^\.(avif|jpg|webp|png)$/);
    if ('lossless' in record && record.lossless === true) {
      assert.match(ext, /^\.(webp|png)$/);
      return;
    }
    assert.ok(
      'score' in record &&
        Number.isFinite(record.score) &&
        record.score >= qualityPolicy.minimum &&
        record.score <= 100,
      `图片质量未达标 ${name}`,
    );
  }
}

// 静态导出中每张 AVIF 有 WebP 回退，分享图独立，内容哈希与部署清单一致
async function checkManifest({ media, manifest }: BuildContext) {
  assert.ok(media && manifest, '校验媒体前需要先完成媒体清理并生成清单');
  for (const [file, { source }] of media.refs) {
    assert.ok(manifest[file], `${source} 引用了不存在的 ${file}`);
  }
  for (const { page, tag } of media.shareImages) {
    assert.match(tag, /\.(jpg|jpeg|png)"/, `${page} 的分享图格式不正确 ${tag}`);
  }
  const avifs = new Set<string>();
  for (const { page, avif, webp } of media.pictures) {
    assert.ok(webp, `${page} 缺少 WebP 回退 ${avif}`);
    const avifSize = media.refs.get(avif)?.size;
    const webpSize = media.refs.get(webp)?.size;
    assert.ok(avifSize && webpSize, `${page} 双格式图片缺失 ${avif} / ${webp}`);
    assert.ok(
      shouldAddAvif(webpSize, avifSize),
      `${page} 的 AVIF 节省不足 ${avif}`,
    );
    avifs.add(avif);
  }

  for (const [file, digest] of Object.entries(manifest)) {
    if (!file.startsWith('compressions/')) continue;
    assert.ok(media.refs.has(file), `未引用 ${file}`);
    if (file.endsWith('.avif')) assert.ok(avifs.has(file), `缺少回退 ${file}`);
    await checkPublishedMedia(file, digest);
  }
}

export const mediaTestTask = {
  name: '校验媒体产物',
  run: checkManifest,
} satisfies BuildTask;
