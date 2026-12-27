import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { isJunk } from './junk-cleanup';
import { readTextAndHash, type TextHashes } from './manifest';
import type { BuildTask } from './run-tasks';

export interface MediaReferences {
  // 和部署清单使用相同的相对路径。记录首次引用位置，生成清单时填入实际字节数。
  refs: Map<string, { source: string; size?: number }>;
  pictures: { page: string; avif: string; webp?: string }[];
  shareImages: { page: string; tag: string }[];
}

// 只保留后续任务需要的信息，正文随读随释放。
export async function collectMedia(outDir: string) {
  const media: MediaReferences = {
    refs: new Map(),
    pictures: [],
    shareImages: [],
  };
  const textHashes: TextHashes = new Map();
  const junk: string[] = [];
  for (const entry of await readdir(outDir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    if (isJunk(entry.name)) junk.push(file);
    if (!/\.(html|txt|rsc|js|css|xml)$/.test(entry.name)) continue;
    const text = await readTextAndHash(file, textHashes);
    for (const [key] of text.matchAll(
      /compressions\/[0-9a-f]{64}\.(?:webp|avif|jpg|png|mp4|mp3)\b/g,
    )) {
      if (!media.refs.has(key)) media.refs.set(key, { source: file });
    }
    // HTML/RSC 为 /_next/static/media/...，CSS 也可能使用 ../media/...。
    for (const [, url] of text.matchAll(
      /(?:\b_next\/static|\.\.)\/media\/([^"'\\/?#\s<>]+?\.\w+)(?=$|["'\\/?#\s<>()])/g,
    )) {
      const key = `_next/static/media/${decodeURIComponent(url)}`;
      if (!media.refs.has(key)) media.refs.set(key, { source: file });
    }
    if (!entry.name.endsWith('.html')) continue;
    for (const [tag] of text.matchAll(
      /<meta\b[^>]*\sproperty="og:image"[^>]*>/gi,
    )) {
      media.shareImages.push({ page: file, tag });
    }
    // 同一份 AVIF 可以出现在多个页面，每次使用都需要有自己的 WebP 回退。
    for (const [picture] of text.matchAll(
      /<picture\b[^>]*>[\s\S]*?<\/picture>/gi,
    )) {
      const avif =
        /<source\b[^>]*\ssrcset="\/(compressions\/[^"]+\.avif)"/i.exec(
          picture,
        )?.[1];
      if (!avif) continue;
      const webp = /<img\b[^>]*\ssrc="\/([^"]+\.webp)"/i.exec(picture)?.[1];
      media.pictures.push({
        page: file,
        avif,
        webp: webp && decodeURIComponent(webp),
      });
    }
  }
  return { media, textHashes, junk };
}

export const collectMediaTask: BuildTask = {
  name: '收集媒体引用和文本哈希',
  async run(ctx) {
    const { media, textHashes, junk } = await collectMedia('out');
    ctx.media = media;
    ctx.textHashes = textHashes;
    ctx.junk = junk;
  },
};
