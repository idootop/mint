import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

import type { VideoProps } from '@/common/components/Video';

import { assetURL2LocalPath } from './assets';
import { encodeFirstPassing, ffmpeg, probeStream, transcode } from './ffmpeg';
import { selectWebp, webpOptions, withReference } from './image-quality';
import { cachedMedia, saveMedia } from './media';
import { qualityPolicy, videoPolicy } from './media-policy';

interface VideoStream {
  width: number;
  height: number;
  codec_name?: string;
  pix_fmt?: string;
  nb_frames?: string;
  sample_aspect_ratio?: string;
  tags?: { rotate?: string };
  side_data_list?: { rotation?: number }[];
}

function rotation(stream: VideoStream) {
  return (
    stream.side_data_list?.find((side) => side.rotation != null)?.rotation ??
    Number(stream.tags?.rotate ?? 0)
  );
}

export function displaySize(stream: VideoStream) {
  const [x, y] = stream.sample_aspect_ratio?.split(':').map(Number) ?? [];
  const width = Math.round(stream.width * (x > 0 && y > 0 ? x / y : 1));
  const height = stream.height;
  if (!(width > 0 && height > 0)) return;
  return Math.abs(rotation(stream)) % 180 === 90
    ? { width: height, height: width }
    : { width, height };
}

// 逐帧比较亮度和色度，同时限制低分帧。帧数不齐时不能靠较短的片段通过。
export function videoScore(log: string, frames: number) {
  const scores = Array.from(log.matchAll(/All:([-\d.]+)/g), (m) =>
    Number(m[1]),
  );
  if (
    scores.length !== frames ||
    !scores.length ||
    scores.some((v) => !Number.isFinite(v) || v > 1)
  )
    return;
  scores.sort((a, b) => a - b);
  const mean = scores.reduce((sum, v) => sum + v, 0) / scores.length;
  const p05 = scores[Math.floor((scores.length - 1) * 0.05)];
  if (mean >= videoPolicy.minimumMean && p05 >= videoPolicy.minimumP05)
    return { mean, p05 };
}

async function encodeVideo(file: string, stream: VideoStream) {
  const copy = ['-map', '0', '-c', 'copy', '-movflags', '+faststart'];
  const remux = await transcode(file, copy, 'mp4');
  const frames = Number(stream.nb_frames);
  if (
    stream.codec_name === 'h264' &&
    ['yuv420p', 'yuvj420p'].includes(stream.pix_fmt ?? '') &&
    !rotation(stream) &&
    frames > 0
  ) {
    const src = await encodeFirstPassing(file, {
      format: 'mp4',
      limit: remux.length,
      levels: videoPolicy.crfs,
      args: (crf) => [
        ...copy,
        '-c:v:0',
        'libx264',
        '-preset',
        videoPolicy.preset,
        '-threads:v:0',
        '2',
        '-crf:v:0',
        String(crf),
        '-fps_mode:v:0',
        'passthrough',
      ],
      async assess(output, crf) {
        const { stdout } = await ffmpeg([
          '-v',
          'error',
          '-i',
          file,
          '-i',
          output,
          '-filter_complex',
          '[0:v:0]settb=AVTB,setpts=PTS-STARTPTS[ref];[1:v:0]settb=AVTB,setpts=PTS-STARTPTS[out];[out][ref]ssim=stats_file=-:shortest=1',
          '-an',
          '-f',
          'null',
          '-',
        ]);
        const score = videoScore(stdout, frames);
        if (score) return { crf, ...score };
      },
    });
    if (src) return { src };
  }
  return { src: await saveMedia(remux, 'mp4', { remux: true }) };
}

async function createPoster(file: string, data: Buffer) {
  const recipe = {
    posterWidth: 480,
    qualityPolicy,
    webpOptions,
    sharp: sharp.versions,
  };
  return cachedMedia(data, recipe, async () => {
    const png = await transcode(
      file,
      ['-frames:v', '1', '-vf', `scale=min(${recipe.posterWidth}\\,iw):-2`],
      'png',
    );
    // 统一用 Sharp 输出 sRGB PNG，避免 FFmpeg 的颜色标签影响同尺寸评分。
    const { data: frame, info } = await sharp(png)
      .png()
      .toBuffer({ resolveWithObject: true });
    const lossless = await sharp(frame).webp({ lossless: true }).toBuffer();
    const poster =
      Math.min(info.width, info.height) < 8
        ? undefined
        : await withReference(frame, (measure) =>
            selectWebp(frame, measure, lossless.length),
          );
    return {
      poster: await saveMedia(
        poster?.buffer ?? lossless,
        'webp',
        poster ?? { lossless: true },
      ),
    };
  });
}

export async function prepareVideo(props: VideoProps & { src: string }) {
  const file = assetURL2LocalPath(props.src);
  if (!file || !/\.(mp4|mov|m4v|3gp|webm|mkv)$/i.test(file)) return;
  const dev = process.env.NODE_ENV === 'development';
  const stream = await probeStream<VideoStream>(file, 'v:0').catch((error) => {
    if (!dev) throw error;
    return undefined;
  });
  if (!stream) return;
  const size = displaySize(stream);
  const dimensions = size && {
    width: props.width ?? size.width,
    aspectRatio: props.aspectRatio ?? size.width / size.height,
  };
  if (dev || !/\.mp4$/i.test(file)) return dimensions;
  const data = await readFile(file);
  const video = await cachedMedia(data, videoPolicy, () =>
    encodeVideo(file, stream),
  );
  const poster =
    props.controls && !props.autoPlay && !props.poster
      ? await createPoster(file, data)
      : undefined;
  return { ...dimensions, ...video, ...poster };
}
