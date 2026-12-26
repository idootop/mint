import { openAsBlob } from 'node:fs';
import { createFile, MP4BoxBuffer } from 'mp4box';

import { assetURL2LocalPath } from './assets';

type VideoSize = { width: number; height: number };

const kVideoSizes = new Map<string, Promise<VideoSize | undefined>>();

async function readVideoSize(filePath: string): Promise<VideoSize | undefined> {
  const file = await openAsBlob(filePath);
  const mp4 = createFile();
  let offset = 0;

  // moov 可能在文件末尾，按解析器给出的偏移跳过视频数据。
  while (offset < file.size) {
    const chunk = await file.slice(offset, offset + 64 * 1024).arrayBuffer();
    const next = mp4.appendBuffer(MP4BoxBuffer.fromArrayBuffer(chunk, offset));
    if (mp4.moov) {
      break;
    }
    if (next <= offset) {
      return;
    }
    offset = next;
  }

  const track = mp4.getInfo().videoTracks?.[0];
  if (!track) {
    return;
  }

  // 轨道显示尺寸已考虑非方形像素，旋转 90° 或 270° 时还需交换宽高。
  const width = Math.round(track.track_width);
  const height = Math.round(track.track_height);
  if (width > 0 && height > 0) {
    return track.matrix[0] === 0 && track.matrix[1] !== 0
      ? { width: height, height: width }
      : { width, height };
  }
}

export function processVideo(src?: string) {
  const filePath = assetURL2LocalPath(src?.split(/[?#]/, 1)[0]);
  if (!filePath || !/\.(mp4|mov|m4v|3gp)$/i.test(filePath)) {
    return;
  }

  let task = kVideoSizes.get(filePath);
  if (!task) {
    task = readVideoSize(filePath).catch(() => {
      // 开发时资源可能尚未写入磁盘，允许后续渲染重试。
      kVideoSizes.delete(filePath);
      return undefined;
    });
    kVideoSizes.set(filePath, task);
  }
  return task;
}
