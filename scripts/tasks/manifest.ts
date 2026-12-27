/**
 * 为构建产物 out/ 生成文件 hash 清单（manifest）。
 *
 * 用途：部署到对象存储时，先读取云端上一版的清单，比对后只上传内容真正变化
 * 的文件——文件名带 hash 的静态资源本来就不会重复，但图片、RSC 载荷这类
 * 同名文件每次全量覆盖很浪费，靠清单可以跳过。
 *
 * 产物：out/manifest.json
 *   {
 *     "version": 1,
 *     "generatedAt": "2026-11-11T14:00:00.000Z",
 *     "files": { "index.html": "sha256:...", "images/a.png": "sha256:..." }
 *   }
 *
 * 清单本身也参与上传（不过不放进 files 映射里，避免自我引用）。
 */
import { createHash } from 'node:crypto';
import { createReadStream, type Dirent } from 'node:fs';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isJunk } from './junk-cleanup';
import type { BuildContext, BuildTask } from './run-tasks';

const kOutDir = 'out';
const kManifestName = 'manifest.json';
const kManifestVersion = 1;

export type TextHashes = Map<string, { digest: string; version: string }>;

async function fileVersion(file: string) {
  const { ino, size, mtimeNs, ctimeNs } = await stat(file, { bigint: true });
  return `${ino}:${size}:${mtimeNs}:${ctimeNs}`;
}

// 引用扫描需要解码文本，部署清单则必须按原始字节计算，不能对解码后的字符串取哈希。
export async function readTextAndHash(file: string, hashes: TextHashes) {
  const version = await fileVersion(file);
  const data = await readFile(file);
  const digest = `sha256:${createHash('sha256').update(data).digest('hex')}`;
  hashes.set(path.resolve(file), { digest, version });
  return data.toString('utf8');
}

async function hashFile(file: string) {
  const hash = createHash('sha256');
  const stream = createReadStream(file);
  for await (const chunk of stream) hash.update(chunk);
  return { digest: `sha256:${hash.digest('hex')}`, size: stream.bytesRead };
}

export async function collectManifestFiles(
  root: string,
  { textHashes, media }: BuildContext = {},
) {
  const files: Record<string, string> = {};
  const addFile = async (entry: Dirent) => {
    if (!entry.isFile()) return;
    const file = path.join(entry.parentPath, entry.name);
    const key = path.relative(root, file).split(path.sep).join('/');
    if (key === kManifestName || key.split('/').some(isJunk)) return;

    const cached = textHashes?.get(path.resolve(file));
    if (cached) {
      // 文本改写后媒体引用也可能过期，不能只重算哈希就发布。
      if (cached.version !== (await fileVersion(file)))
        throw new Error(`媒体扫描后文件发生变化，请重新构建 ${key}`);
      files[key] = cached.digest;
      return;
    }
    const { digest, size } = await hashFile(file);
    files[key] = digest;
    const ref = media?.refs.get(key);
    if (ref) ref.size = size;
  };

  // 以清理后的实际目录为准。分批打开文件，避免媒体较多时耗尽文件描述符。
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const batchSize = 32;
  for (let i = 0; i < entries.length; i += batchSize) {
    await Promise.all(entries.slice(i, i + batchSize).map(addFile));
  }
  return files;
}

const manifest = async (ctx: BuildContext) => {
  const root = path.join(process.cwd(), kOutDir);
  const files = await collectManifestFiles(root, ctx);
  const sorted = Object.fromEntries(
    Object.keys(files)
      .sort()
      .map((key) => [key, files[key]]),
  );
  const manifest = {
    version: kManifestVersion,
    generatedAt: new Date().toISOString(),
    files: sorted,
  };
  await writeFile(
    path.join(root, kManifestName),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );
  const count = Object.keys(sorted).length;
  console.log(`✅ ${kOutDir}/${kManifestName}（${count} 个文件）`);
  return sorted;
};

export const manifestTask: BuildTask = {
  name: '生成产物 hash 清单（manifest.json）',
  async run(ctx) {
    ctx.manifest = await manifest(ctx);
  },
};
