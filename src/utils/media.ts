import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { hashSha256 } from './hash';
import type { Candidate } from './image-quality';

export const mediaCache = path.join(process.cwd(), '.next/cache/mint-media');

type Variants = { src?: string; avifSrc?: string; poster?: string };

export type StreamAssessment =
  | { bitrate: number; siSdr: number }
  | { crf: number; mean: number; p05: number };

type Assessment =
  | StreamAssessment
  | Pick<Candidate, 'quality' | 'score'>
  | { lossless: true }
  | { remux: true };

const assessmentPath = (name: string) =>
  path.join(mediaCache, `${name}.quality.json`);

export async function readMediaAssessment(name: string): Promise<Assessment> {
  try {
    return JSON.parse(await readFile(assessmentPath(name), 'utf8'));
  } catch (cause) {
    throw new Error(`无法读取媒体质量缓存 ${name}`, { cause });
  }
}

// 在同一个静态生成进程内保持组件完成顺序。缓存冷热或 FFmpeg 耗时不同
// 不应改变 React 流中媒体与元数据的排列，导致无变化的页面被重复上传。
let queue: Promise<void> = Promise.resolve();

export function queueMedia<T>(run: () => Promise<T>) {
  if (process.env.NODE_ENV === 'development') return run();
  const task = queue.then(run);
  queue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}

// 多个静态生成进程可能同时处理相同封面。写完再原子替换，避免读到半个文件。
async function writeAtomic(file: string, data: Buffer | string) {
  const temp = `${file}.${randomUUID()}.tmp`;
  await writeFile(temp, data);
  await rename(temp, file);
}

// 对实际输出取哈希，编码参数变更不会污染长缓存，相同内容也只发布一次。
export async function saveMedia(
  data: Buffer,
  extension: string,
  assessment: Assessment,
) {
  const name = `${await hashSha256(data)}.${extension}`;
  await writeAtomic(path.join(mediaCache, name), data);
  // 评分随缓存保留，构建测试可验证每个发布文件，避免把候选 Buffer 写进 JSON。
  const result =
    'score' in assessment
      ? { quality: assessment.quality, score: assessment.score }
      : assessment;
  await writeAtomic(assessmentPath(name), JSON.stringify(result));
  return `/compressions/${name}`;
}

// 缓存中只存生成的 URL，原文件的 Next.js 路径由本次构建提供。
export async function cachedMedia(
  data: Buffer,
  recipe: object,
  generate: () => Promise<Variants>,
): Promise<Variants> {
  const key = await hashSha256(
    JSON.stringify([await hashSha256(data), recipe]),
  );
  const file = path.join(mediaCache, `${key}.json`);
  if (existsSync(file)) {
    const cached: Variants = JSON.parse(await readFile(file, 'utf8'));
    if (
      Object.values(cached).every((url) => {
        const name = path.basename(url);
        return (
          existsSync(path.join(mediaCache, name)) &&
          existsSync(assessmentPath(name))
        );
      })
    ) {
      return cached;
    }
  }
  await mkdir(mediaCache, { recursive: true });
  const result = await generate();
  await writeAtomic(file, JSON.stringify(result));
  return result;
}
