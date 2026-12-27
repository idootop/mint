import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtempDisposable,
  readdir,
  readFile,
  rename,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';

import { BaseImageView } from '@/components/Image/BaseImageView';
import { withMedia } from '@/components/withMedia';
import { audioScore, prepareAudio } from '@/utils/audio';
import { bodyImageWidth, prepareImage } from '@/utils/image';
import { animationScore, smallestPassing } from '@/utils/image-quality';
import { mediaCache } from '@/utils/media';
import { qualityPolicy, shouldAddAvif } from '@/utils/media-policy';
import { displaySize, videoScore } from '@/utils/video';

import { collectMedia } from '../scripts/tasks/collect-media';
import { junkCleanupTask } from '../scripts/tasks/junk-cleanup';
import { collectManifestFiles } from '../scripts/tasks/manifest';
import { publishMedia } from '../scripts/tasks/media-cleanup';
import { hasFastStart, mediaTestTask } from '../scripts/tasks/media-test';

test('AVIF 必须同时省下 20 KB 和 20%', () => {
  assert.equal(shouldAddAvif(100_000, 80_000), true);
  assert.equal(shouldAddAvif(50_000, 31_000), false);
  assert.equal(shouldAddAvif(200_000, 165_000), false);
  assert.equal(shouldAddAvif(200_000, 205_000), false);
});

test('正文和窄容器按显示宽度取样', () => {
  assert.equal(bodyImageWidth(), 1200);
  assert.equal(bodyImageWidth(160), 480);
  assert.equal(bodyImageWidth('320px'), 960);
  assert.equal(bodyImageWidth('100%'), 1200);
  assert.equal(bodyImageWidth('60%'), 720);
});

test('单边尺寸保留原图比例，双边尺寸沿用指定宽高', async () => {
  await mkdir('.next/static', { recursive: true });
  await using temp = await mkdtempDisposable('.next/static/image-test-');
  await writeFile(
    path.join(temp.path, 'sample.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="729"/>',
  );
  const src = `/_next/static/${path.basename(temp.path)}/sample.svg`;
  const BaseImage = withMedia(BaseImageView, prepareImage);
  for (const size of [{ width: 200 }, { height: 270 }]) {
    const { props } = await BaseImage({ src, ...size });
    assert.partialDeepStrictEqual(props, {
      width: 200,
      height: undefined,
      intrinsicSize: { width: 540, height: 729 },
    });
  }
  const both = await BaseImage({ src, width: 200, height: 100 });
  assert.partialDeepStrictEqual(both.props, { width: 200, height: 100 });
});

test('媒体入口只预处理本地资源，保留原有组件属性与带参数的 URL', async () => {
  const Media = withMedia(
    (_props: { src?: string; alt?: string }) => null,
    async ({ src }) => ({ src: `${src}.processed` }),
  );
  assert.deepEqual(
    (await Media({ src: '/public/demo.mp4', alt: '演示' })).props,
    {
      src: '/demo.mp4.processed',
      alt: '演示',
    },
  );
  for (const src of [
    'https://example.com/icon.svg',
    'data:image/png;base64,AA==',
    'blob:https://example.com/demo',
    '/audio.mp3?download=1',
    '/video.mp4#t=1',
    undefined,
  ]) {
    assert.deepEqual((await Media({ src })).props, { src });
  }
});

test('按解码评分达标边界搜索，拒绝超出大小预算和无效分数', async () => {
  const encode = async (q: number) => Buffer.alloc(q);
  const score = async (b: Buffer) => b.length + 10;
  const levels = [50, 60, 70, 80, 90];
  const passing = await smallestPassing(levels, encode, score);
  assert.equal(passing?.quality, 70);
  assert.equal(passing?.score, 80);
  assert.equal(await smallestPassing(levels, encode, score, 70), undefined);
  assert.equal(
    await smallestPassing(levels, encode, async () => 79.99),
    undefined,
  );
  await assert.rejects(
    smallestPassing(levels, encode, async () => NaN),
    /SSIMULACRA2/,
  );
});

test('FFprobe 按像素宽高比和旋转角度推导视频显示尺寸', () => {
  const stream = { width: 720, height: 480, sample_aspect_ratio: '8:9' };
  assert.deepEqual(displaySize(stream), { width: 640, height: 480 });
  assert.deepEqual(
    displaySize({ ...stream, side_data_list: [{ rotation: -90 }] }),
    { width: 480, height: 640 },
  );
  assert.deepEqual(displaySize({ ...stream, tags: { rotate: '270' } }), {
    width: 480,
    height: 640,
  });
  assert.equal(displaySize({ width: 0, height: 480 }), undefined);
});

test('动图的第二帧失真、时间或循环次数改变均不能通过', async () => {
  const animation = (value: number, duration = 100, loop = 0) =>
    sharp(
      Buffer.concat([
        Buffer.alloc(32 * 32 * 3),
        Buffer.alloc(32 * 32 * 3, value),
      ]),
      {
        raw: { width: 32, height: 64, pageHeight: 32, channels: 3 },
      },
    )
      .webp({ lossless: true, delay: [100, duration], loop })
      .toBuffer();
  const source = await animation(255);
  assert.ok((await animationScore(source, source)) >= 99);
  for (const changed of [
    await animation(32),
    await animation(255, 200),
    await animation(255, 100, 2),
  ]) {
    assert.ok((await animationScore(source, changed)) < qualityPolicy.minimum);
  }
});

test('实际 WAV 样本生成更小的合格 MP3，常规码率 MP3 不再转码', async () => {
  await mkdir('.next/static', { recursive: true });
  await using temp = await mkdtempDisposable('.next/static/audio-test-');
  const dir = temp.path;
  const input = await readFile('app/projects/hack/x-tts/demo.wav');
  await writeFile(path.join(dir, 'sample.wav'), input);
  const url = '/_next/static/' + path.basename(dir);
  const converted = await prepareAudio({ src: `${url}/sample.wav` });
  assert.ok(converted?.src);
  assert.match(converted.src, /\.mp3$/);
  const output = await readFile(
    path.join(mediaCache, path.basename(converted.src)),
  );
  assert.ok(output.length < input.length);
  await writeFile(path.join(dir, 'sample.mp3'), output);
  const untouched = await prepareAudio({ src: `${url}/sample.mp3` });
  assert.equal(untouched?.src, undefined);
});

test('音频取最差声道，视频同时检查平均分、低分帧和帧数', () => {
  const log = 'SI-SDR ch0: 36.0 dB\nSI-SDR ch1: 29.5 dB';
  assert.equal(audioScore(log, 2), 29.5);
  assert.equal(audioScore(log, 3), undefined);
  assert.equal(audioScore('SI-SDR ch0: nan dB', 1), undefined);
  assert.equal(videoScore('All:0.99', 2), undefined);
  assert.equal(videoScore('All:0.97', 1), undefined);
  assert.equal(videoScore('All:0.99 '.repeat(19) + 'All:0.93', 20), undefined);
  assert.deepEqual(videoScore('All:0.98', 1), { mean: 0.98, p05: 0.98 });
});

test('发布 HTML、RSC、CSS 引用，清理孤立文件，缺失的衍生图使构建失败', async () => {
  await using temp = await mkdtempDisposable(
    path.join(tmpdir(), 'mint-media-'),
  );
  const root = temp.path;
  const cache = path.join(root, 'cache');
  const out = path.join(root, 'out');
  const next = path.join(out, '_next/static/media');
  const target = path.join(out, 'compressions');
  for (const dir of [cache, next, target])
    await mkdir(dir, { recursive: true });
  const name = 'a'.repeat(64);
  await writeFile(
    path.join(out, 'index.html'),
    `<meta property="og:image" content="/cover.jpg"/><picture><source srcSet="/compressions/${name}.avif" type="image/avif"/><img src="/compressions/${name}.webp"/></picture>`,
  );
  await writeFile(
    path.join(out, 'page.txt'),
    `"/compressions/${name}.mp4" "/compressions/${name}.mp3"`,
  );
  await writeFile(
    path.join(out, 'style.css'),
    'url(../media/keep%20me.png?v=1)',
  );
  await writeFile(
    path.join(out, 'manifest.json'),
    '"/_next/static/media/unused.png"',
  );
  for (const ext of ['webp', 'avif', 'mp4', 'mp3'])
    await writeFile(path.join(cache, `${name}.${ext}`), ext);
  await writeFile(path.join(next, 'keep me.png'), '');
  await writeFile(path.join(next, 'font.woff2'), '');
  await writeFile(path.join(next, '.DS_Store'), '');
  await writeFile(path.join(next, 'unused.png'), '');
  await writeFile(path.join(target, `${name}.jpg`), '');
  const ctx = await collectMedia(out);
  const { media: references } = ctx;
  const { removed, bytes } = await publishMedia(out, references, cache);
  assert.deepEqual(ctx.junk, [path.join(next, '.DS_Store')]);
  await junkCleanupTask.run(ctx);
  assert.equal(removed, 2);
  assert.equal(bytes, 0);
  assert.equal(references.refs.size, 5);
  assert.equal(
    references.refs.get(`compressions/${name}.mp3`)?.source,
    path.join(out, 'page.txt'),
  );
  assert.deepEqual(references.pictures, [
    {
      page: path.join(out, 'index.html'),
      avif: `compressions/${name}.avif`,
      webp: `compressions/${name}.webp`,
    },
  ]);
  assert.equal(references.shareImages[0].page, path.join(out, 'index.html'));
  assert.deepEqual((await readdir(next)).sort(), ['font.woff2', 'keep me.png']);
  assert.deepEqual(
    (await readdir(target)).sort(),
    ['avif', 'mp3', 'mp4', 'webp'].map((ext) => `${name}.${ext}`),
  );
  assert.equal((await readdir(cache)).length, 4);
  await writeFile(path.join(out, 'missing.rsc'), `/compressions/${name}.jpg`);
  const { media } = await collectMedia(out);
  await assert.rejects(publishMedia(out, media, cache), { code: 'ENOENT' });
});

test('清单复用文本原始字节的哈希，按清理后的文件列表补齐其余哈希', async () => {
  await using temp = await mkdtempDisposable(path.join(tmpdir(), 'mint-hash-'));
  const out = temp.path;
  const page = path.join(out, 'nested/index.html');
  const data = Buffer.from([0xef, 0xbb, 0xbf, 0xff, 0x0d, 0x0a]);
  const digest = (bytes: Buffer) =>
    `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
  await mkdir(path.dirname(page));
  await writeFile(page, data);
  const { textHashes } = await collectMedia(path.relative(process.cwd(), out));
  assert.equal(textHashes.size, 1);
  assert.equal(textHashes.get(page)?.digest, digest(data));
  const asset = Buffer.from('published');
  await writeFile(path.join(out, 'test.bin'), asset);
  const files = await collectManifestFiles(out, { textHashes });
  assert.deepEqual(files, {
    'nested/index.html': digest(data),
    'test.bin': digest(asset),
  });
  assert.deepEqual(await collectManifestFiles(out), files);
  // 同长度替换也会让已收集的引用过期，不能继续沿用旧哈希。
  const replacement = path.join(out, 'new.html');
  await writeFile(replacement, Buffer.alloc(data.length));
  await rename(replacement, page);
  await assert.rejects(
    collectManifestFiles(out, { textHashes }),
    /扫描后文件发生变化/,
  );
});

test('校验复用本次扫描的引用和清单哈希，缺失或不匹配时中止', async () => {
  const name = `${'a'.repeat(64)}.webp`;
  const media = {
    refs: new Map([[`compressions/${name}`, { source: 'index.html' }]]),
    pictures: [],
    shareImages: [],
  };
  const check = async (manifest: Record<string, string>) =>
    mediaTestTask.run({ media, manifest });
  await assert.rejects(check({}), /index.html 引用了不存在的/);
  await assert.rejects(
    check({ [`compressions/${name}`]: `sha256:${'b'.repeat(64)}` }),
    /媒体内容与文件名不匹配/,
  );
});

test('每页单独检查 AVIF 回退，同时校验没有转码的原始资源', async () => {
  await using temp = await mkdtempDisposable(path.join(tmpdir(), 'mint-webp-'));
  const out = temp.path;
  const avif = `compressions/${'a'.repeat(64)}.avif`;
  const webp = `compressions/${'b'.repeat(64)}.webp`;
  const source = `<source type="image/avif" srcset="/${avif}">`;
  await writeFile(
    path.join(out, 'one.html'),
    `<picture>${source}<img src="/${webp}"></picture>`,
  );
  await writeFile(
    path.join(out, 'two.html'),
    `<picture>${source}<img src="/bad.jpg"></picture><img src="/_next/static/media/keep.webp">`,
  );
  await mkdir(path.join(out, 'compressions'));
  await writeFile(path.join(out, avif), Buffer.alloc(80_000));
  await writeFile(path.join(out, webp), Buffer.alloc(100_000));
  const ctx = await collectMedia(out);
  const { media } = ctx;
  assert.equal(media.pictures.length, 2);
  const manifest = await collectManifestFiles(out, ctx);
  assert.equal(media.refs.get(avif)?.size, 80_000);
  await assert.rejects(
    mediaTestTask.run({ media, manifest }),
    /two.html 引用了不存在的 _next\/static\/media\/keep.webp/,
  );
  manifest['_next/static/media/keep.webp'] = 'digest';
  await assert.rejects(
    mediaTestTask.run({ media, manifest }),
    /two.html 缺少 WebP 回退/,
  );
});

test('MP4 按顶层 box 判断索引前置，支持扩展长度且忽略负载内的同名字符串', async () => {
  await using temp = await mkdtempDisposable(path.join(tmpdir(), 'mint-mp4-'));
  const file = path.join(temp.path, 'sample.mp4');
  const atom = (name: string, data = '') => {
    const buf = Buffer.alloc(8 + data.length);
    buf.writeUInt32BE(buf.length);
    buf.write(name + data, 4);
    return buf;
  };
  const extended = Buffer.alloc(16);
  extended.writeUInt32BE(1);
  extended.write('free', 4);
  extended.writeBigUInt64BE(BigInt(16), 8);
  await writeFile(file, Buffer.concat([extended, atom('moov'), atom('mdat')]));
  assert.ok(await hasFastStart(file));
  await writeFile(
    file,
    Buffer.concat([atom('free', 'moov'), atom('mdat'), atom('moov')]),
  );
  assert.equal(await hasFastStart(file), false);
  await writeFile(file, extended.subarray(0, 10));
  assert.equal(await hasFastStart(file), false);
});
