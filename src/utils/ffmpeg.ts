import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

import { mediaCache, type StreamAssessment, saveMedia } from './media';

const run = promisify(execFile);

export async function probeStream<T>(file: string, stream: 'a:0' | 'v:0') {
  const { stdout } = await run('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    stream,
    '-show_streams',
    '-of',
    'json',
    file,
  ]);
  return JSON.parse(stdout).streams?.[0] as T | undefined;
}

export function ffmpeg(args: string[]) {
  return run('ffmpeg', ['-nostdin', '-hide_banner', '-nostats', ...args], {
    maxBuffer: 16 * 1024 * 1024,
  });
}

// 采用可寻址的临时文件，MP3 需要写入编码延迟和填充，MP4 需要前移索引。
async function withOutput<T>(
  extension: string,
  run: (output: string) => Promise<T>,
) {
  const output = path.join(mediaCache, `${randomUUID()}.${extension}`);
  try {
    return await run(output);
  } finally {
    await rm(output, { force: true });
  }
}

export function transcode(file: string, args: string[], format: 'mp4' | 'png') {
  return withOutput(format, async (output) => {
    await ffmpeg(['-v', 'error', '-i', file, ...args, output]);
    return readFile(output);
  });
}

// 音视频都从低码率一侧逐档试编，超出大小预算或首次达标时停止。
export function encodeFirstPassing(
  file: string,
  options: {
    format: 'mp3' | 'mp4';
    limit: number;
    levels: number[];
    args: (level: number) => string[];
    assess: (
      output: string,
      level: number,
    ) => Promise<StreamAssessment | undefined>;
  },
) {
  return withOutput(options.format, async (output) => {
    for (const level of options.levels) {
      await ffmpeg([
        '-v',
        'error',
        '-y',
        '-i',
        file,
        ...options.args(level),
        output,
      ]);
      if ((await stat(output)).size >= options.limit) break;
      const assessment = await options.assess(output, level);
      if (assessment)
        return saveMedia(await readFile(output), options.format, assessment);
    }
  });
}
