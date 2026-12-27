import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import sharp, { type Metadata, type WebpOptions } from 'sharp';

import { assetURL2LocalPath, resolveAssetURL } from './assets';
import {
  animationScore,
  selectWebp,
  smallestPassing,
  webpOptions,
  withReference,
} from './image-quality';
import { cachedMedia, queueMedia, saveMedia } from './media';
import { avifPolicy, qualityPolicy, shouldAddAvif } from './media-policy';

const kRecipe = {
  version: 3,
  qualityPolicy,
  sharp: sharp.versions,
  photoEntropy: 5.8,
  animation: { lossless: true, effort: 2 },
  webp: webpOptions,
  avifEffort: 3,
  ...avifPolicy,
} as const;

const animationLevels = [56, 68, 76, 82, 86, 90, 94, 98];

export function bodyImageWidth(size?: string | number) {
  // 正文最多 600 CSS px。窄容器按 3x，正文按 2x，覆盖 350px @3x 手机。
  if (typeof size === 'number' && size > 0)
    return Math.min(Math.ceil(size * 3), 1200);
  if (typeof size === 'string' && /^\d+px$/.test(size)) {
    return bodyImageWidth(Number.parseInt(size, 10));
  }
  if (typeof size === 'string' && /^[1-9]\d?%$/.test(size)) {
    return 12 * Number.parseInt(size, 10);
  }
  return 1200;
}

interface ImageProps {
  src: string;
  avifSrc?: string;
  width?: number;
  height?: number;
  intrinsicSize?: { width: number; height: number };
  placeholder?: string;
  blurDataURL?: string;
}

export async function prepareImage({
  src,
  size,
  width: displayWidth,
  height: displayHeight,
  pixelWidth,
}: {
  src: string;
  size?: number;
  width?: number;
  height?: number;
  pixelWidth?: number;
}): Promise<ImageProps> {
  const file = assetURL2LocalPath(src);
  if (!file || /[?#]/.test(src)) return { src };
  if (process.env.NODE_ENV === 'development' && !existsSync(file))
    return { src };
  const data = await readFile(file);
  const meta = await sharp(data).metadata();
  const { width, height } = meta.autoOrient;
  // 单独指定高度时也按原比例换算为宽度，窄屏上可随容器等比缩小。
  const layoutWidth =
    displayWidth ?? (displayHeight && (displayHeight * width) / height);
  const target = pixelWidth ?? bodyImageWidth(size ?? layoutWidth);
  const wasCompressed =
    ['jpeg', 'png'].includes(meta.format) && data.length >= 200 * 1024;
  // 旧版大图的横幅已按 1280px 发布，避免新规格把它们重新放大。
  const resized = Math.min(width, target, wasCompressed ? 1280 : Infinity);
  const animated = (meta.pages ?? 1) > 1;
  const variants =
    process.env.NODE_ENV === 'development'
      ? {}
      : animated
        ? await cachedMedia(data, { ...kRecipe, animationLevels }, () =>
            encodeAnimation(data, meta),
          )
        : await cachedMedia(data, { ...kRecipe, width: resized }, () =>
            encodeImage(data, meta, resized),
          );

  // 布局沿用旧版的固有宽高，不能让表格按新编码的像素宽度重新分配列宽。
  const scale = wasCompressed ? Math.min(1, 1280 / Math.max(width, height)) : 1;
  const blur = await sharp(data)
    .autoOrient()
    .resize({ width: 8, height: 16, fit: 'inside' })
    .png({ quality: 75 })
    .toBuffer();
  return {
    src,
    ...variants,
    ...(layoutWidth
      ? {
          intrinsicSize: { width, height },
          width: layoutWidth,
          height: displayWidth ? displayHeight : undefined,
        }
      : {
          width: Math.round(width * scale),
          height: Math.round(height * scale),
        }),
    placeholder: 'blur',
    blurDataURL: `data:image/png;base64,${blur.toString('base64')}`,
  };
}

async function encodeAnimation(
  data: Buffer,
  { format, delay, loop, width, height }: Metadata,
) {
  if (!['gif', 'webp'].includes(format) || Math.min(width, height) < 8)
    return {};
  const encode = (options: WebpOptions) =>
    sharp(data, { animated: true })
      .webp({ ...options, delay, loop })
      .toBuffer();
  const lossless = format === 'gif' ? await encode(kRecipe.animation) : data;
  const fallback = lossless.length < data.length ? lossless : data;
  const webp = await smallestPassing(
    animationLevels,
    (quality) => encode({ quality, effort: kRecipe.animation.effort }),
    (buffer) => animationScore(data, buffer),
    fallback.length,
  );
  if (!webp && fallback === data) return {};
  return {
    src: await saveMedia(
      webp?.buffer ?? fallback,
      'webp',
      webp ?? { lossless: true },
    ),
  };
}

async function encodeImage(data: Buffer, { format }: Metadata, width: number) {
  if (!['webp', 'jpeg', 'png', 'gif'].includes(format)) return {};

  const { data: reference, info } = await sharp(data)
    .autoOrient()
    .resize({ width, withoutEnlargement: true })
    .png({ compressionLevel: 1 })
    .toBuffer({ resolveWithObject: true });
  if (Math.min(info.width, info.height) < 8) return {};

  return withReference(reference, async (measure) => {
    // 原始资源也参加大小比较。PNG 额外尝试无损 WebP，保护小字与线条。
    const lossless =
      format === 'png'
        ? await sharp(reference).webp({ lossless: true }).toBuffer()
        : undefined;
    const original =
      lossless && lossless.length < data.length ? lossless : data;
    const webp = await selectWebp(reference, measure, original.length);
    const fallback = webp?.buffer ?? original;
    const result =
      fallback === data
        ? {}
        : {
            src: await saveMedia(fallback, 'webp', webp ?? { lossless: true }),
          };
    if (
      (fallback === data && format !== 'webp') ||
      fallback.length <= kRecipe.minSaving
    )
      return result;

    const stats = await sharp(reference).stats();
    if (!stats.isOpaque) return result;
    const chromaSubsampling =
      stats.entropy >= kRecipe.photoEntropy ? '4:2:0' : '4:4:4';
    const limit = Math.min(
      fallback.length - kRecipe.minSaving,
      Math.floor(fallback.length * (1 - kRecipe.minRatio)),
    );
    const avif = await smallestPassing(
      qualityPolicy.avif,
      (quality) =>
        sharp(reference)
          .avif({ quality, effort: kRecipe.avifEffort, chromaSubsampling })
          .toBuffer(),
      measure,
      limit + 1,
    );
    return avif && shouldAddAvif(fallback.length, avif.buffer.length)
      ? { ...result, avifSrc: await saveMedia(avif.buffer, 'avif', avif) }
      : result;
  });
}

// 分享图只发布 JPEG 或 PNG，供不处理 picture 的抓取器使用。
export function socialImage(url: string) {
  return queueMedia(() => createSocialImage(url));
}

async function createSocialImage(url: string) {
  const src = resolveAssetURL(url);
  const file = assetURL2LocalPath(src);
  if (!file || /[?#]/.test(src) || process.env.NODE_ENV === 'development')
    return src;
  const data = await readFile(file);
  const recipe = {
    format: 'jpeg',
    width: 960,
    qualityPolicy,
    sharp: sharp.versions,
  };
  const result = await cachedMedia(data, recipe, async () => {
    const { data: reference, info } = await sharp(data)
      .autoOrient()
      .resize({ width: recipe.width, withoutEnlargement: true })
      .flatten({ background: 'white' })
      .png()
      .toBuffer({ resolveWithObject: true });
    const jpeg =
      Math.min(info.width, info.height) < 8
        ? undefined
        : await withReference(reference, (measure) =>
            smallestPassing(
              qualityPolicy.jpeg,
              (quality) =>
                sharp(reference)
                  .jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:4:4' })
                  .toBuffer(),
              measure,
              reference.length,
            ),
          );
    return {
      src: jpeg
        ? await saveMedia(jpeg.buffer, 'jpg', jpeg)
        : await saveMedia(reference, 'png', { lossless: true }),
    };
  });
  return result.src ?? src;
}
