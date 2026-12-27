// 编码和发布校验共用同一套参数。读取门槛时无需加载编码器。
export const qualityPolicy = {
  metric: 'ssimulacra2',
  minimum: 80,
  // 码率和画质在不同素材上的变化不相同，重点搜索 80 分附近的档位。
  webp: [
    46, 56, 64, 70, 74, 77, 79, 81, 83, 84, 85, 86, 87, 88, 89, 90, 92, 94, 96,
    98, 100,
  ],
  avif: [35, 43, 50, 54, 57, 60, 62, 64, 65, 66, 68, 70, 72, 74, 77, 80, 85],
  jpeg: [50, 60, 68, 72, 76, 79, 81, 83, 85, 87, 89, 91, 93, 95, 97, 99, 100],
};

export const audioPolicy = {
  version: 2,
  minimumSiSdr: 30,
  mono: [48, 64, 80, 96, 112, 128, 160],
  stereo: [96, 128, 160, 192, 224, 256, 320],
  mp3MinSaving: 0.15,
};

export const videoPolicy = {
  version: 2,
  preset: 'slow',
  crfs: [30, 29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 19, 18],
  minimumMean: 0.98,
  minimumP05: 0.95,
};

export const avifPolicy = { minSaving: 20_000, minRatio: 0.2 };

export function shouldAddAvif(webp: number, avif: number) {
  const saving = webp - avif;
  return saving >= avifPolicy.minSaving && saving >= webp * avifPolicy.minRatio;
}
