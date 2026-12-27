import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

import { qualityPolicy } from './media-policy';

const run = promisify(execFile);

export const webpOptions = {
  effort: 5,
  smartSubsample: true,
  alphaQuality: 100,
} as const;

export function selectWebp(reference: Buffer, measure: Measure, limit: number) {
  return smallestPassing(
    qualityPolicy.webp,
    (quality) =>
      sharp(reference)
        .webp({ ...webpOptions, quality })
        .toBuffer(),
    measure,
    limit,
  );
}

export interface Candidate {
  buffer: Buffer;
  quality: number;
  score: number;
}

// 二分搜索达标边界。编码大小与质量参数未必严格单调，保留实测最小的达标结果。
export async function smallestPassing(
  levels: number[],
  encode: (quality: number) => Promise<Buffer>,
  measure: (buffer: Buffer) => Promise<number>,
  limit = Infinity,
) {
  let best: Candidate | undefined;
  let low = 0;
  let high = levels.length - 1;
  while (low <= high) {
    const index = (low + high) >> 1;
    const quality = levels[index];
    const buffer = await encode(quality);
    if (buffer.length >= (best?.buffer.length ?? limit)) {
      high = index - 1;
      continue;
    }
    const score = await measure(buffer);
    if (!Number.isFinite(score) || score > 100)
      throw new Error(`无效的 SSIMULACRA2 评分 ${score}`);
    if (score >= qualityPolicy.minimum) {
      best = { buffer, quality, score };
      high = index - 1;
    } else {
      low = index + 1;
    }
  }
  return best;
}

export type Measure = (buffer: Buffer) => Promise<number>;

// 编码器可能将连续相同的帧合并。按显示时间对齐，取所有画面的最低分。
export async function animationScore(data: Buffer, buffer: Buffer) {
  const [source, encoded] = await Promise.all(
    [data, buffer].map((input) => sharp(input).metadata()),
  );
  const a = source.delay;
  const b = encoded.delay;
  if (!a?.length || !b?.length || source.loop !== encoded.loop) return 0;
  let i = 0;
  let j = 0;
  let endA = a[0];
  let endB = b[0];
  let score = 100;
  while (i < a.length && j < b.length) {
    const reference = await sharp(data, { page: i })
      .png({ compressionLevel: 1 })
      .toBuffer();
    const candidate = await sharp(buffer, { page: j })
      .png({ compressionLevel: 1 })
      .toBuffer();
    score = Math.min(
      score,
      await withReference(reference, (measure) => measure(candidate)),
    );
    if (score < qualityPolicy.minimum) return score;
    const end = Math.min(endA, endB);
    if (endA === end) endA += a[++i] ?? 0;
    if (endB === end) endB += b[++j] ?? 0;
  }
  return i === a.length && j === b.length ? score : 0;
}

// 参考图已经旋转并缩放到输出尺寸。候选必须经编码、解码再以相同的 PNG 输入打分。
export async function withReference<T>(
  reference: Buffer,
  select: (measure: Measure) => Promise<T>,
) {
  const dir = await mkdtemp(path.join(tmpdir(), 'mint-ssim-'));
  const original = path.join(dir, 'original.png');
  const candidate = path.join(dir, 'candidate.png');
  try {
    await writeFile(original, reference);
    return await select(async (buffer) => {
      await sharp(buffer).png({ compressionLevel: 1 }).toFile(candidate);
      const { stdout } = await run(qualityPolicy.metric, [original, candidate]);
      return stdout.trim() ? Number(stdout) : NaN;
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).syscall === 'spawn ssimulacra2') {
      throw new Error(
        '构建需要 ssimulacra2，请安装 JPEG XL 工具并检查 PATH，详见 scripts/MEDIA.md。',
        { cause: error },
      );
    }
    throw error;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
