import { readFile } from 'node:fs/promises';

import { assetURL2LocalPath } from './assets';
import { encodeFirstPassing, ffmpeg, probeStream } from './ffmpeg';
import { cachedMedia } from './media';
import { audioPolicy } from './media-policy';

interface AudioStream {
  sample_rate: string;
  channels: number;
  bit_rate?: string;
}

// 相对源文件逐声道计算 SI-SDR，取最差声道。静音、缺少结果或分数异常时保留原件。
export function audioScore(log: string, channels: number) {
  const scores = Array.from(
    log.matchAll(/SI-SDR ch\d+:\s*([-+\d.e]+) dB/g),
    (m) => Number(m[1]),
  );
  return scores.length === channels && scores.every(Number.isFinite)
    ? Math.min(...scores)
    : undefined;
}

export async function prepareAudio({ src }: { src: string }) {
  const file = assetURL2LocalPath(src);
  if (
    !file ||
    !/\.(wav|mp3)$/i.test(file) ||
    process.env.NODE_ENV === 'development'
  )
    return;
  const mp3 = /\.mp3$/i.test(file);
  const data = await readFile(file);
  return cachedMedia(data, { audioPolicy, mp3 }, async () => {
    const stream = await probeStream<AudioStream>(file, 'a:0');
    if (!stream || ![1, 2].includes(stream.channels)) return {};
    const rate = Number(stream.sample_rate);
    if (
      ![8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000].includes(
        rate,
      )
    )
      return {};
    const mono = stream.channels === 1;
    const current = Number(stream.bit_rate) / 1000;
    // 已有常规码率的 MP3 直接使用，避免多次有损编码。
    if (mp3 && !(current > (mono ? 128 : 192))) return {};
    const levels = (mono ? audioPolicy.mono : audioPolicy.stereo).filter(
      (bitrate) =>
        (rate >= 32000 || bitrate <= 160) && (!mp3 || bitrate < current),
    );
    const encoded = await encodeFirstPassing(file, {
      format: 'mp3',
      limit: data.length * (mp3 ? 1 - audioPolicy.mp3MinSaving : 1),
      levels,
      args: (bitrate) => [
        '-map',
        '0:a:0',
        '-map_metadata',
        '-1',
        '-c:a',
        'libmp3lame',
        '-ar',
        stream.sample_rate,
        '-b:a',
        `${bitrate}k`,
      ],
      async assess(output, bitrate) {
        const { stderr } = await ffmpeg([
          '-i',
          file,
          '-i',
          output,
          '-filter_complex',
          '[0:a:0][1:a:0]asisdr',
          '-vn',
          '-f',
          'null',
          '-',
        ]);
        const siSdr = audioScore(stderr, stream.channels);
        if (siSdr !== undefined && siSdr >= audioPolicy.minimumSiSdr)
          return { bitrate, siSdr };
      },
    });
    return encoded ? { src: encoded } : {};
  });
}
