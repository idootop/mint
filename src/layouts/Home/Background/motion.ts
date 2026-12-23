import { createRenderer } from './geometry';

// 离中线的距离（屏宽比例）、起始高度（从顶部算）、基准直径、上浮周期（秒）。
// CSS 上浮和 3D 旋转共用同一组轨道。
export const tracks = [
  [-0.425, 0.585, 38, 10.7],
  [0.162, 0.176, 33, 9.8],
  [-0.134, 0.755, 29, 9.1],
  [0.44, 0.852, 43, 10.2],
  [-0.115, 0.228, 41, 9.6],
  [0.383, 0.261, 79, 6.18],
  [-0.013, 0.428, 69, 5.86],
  [-0.2, 0.845, 62, 6.28],
  [0.115, 1.087, 53, 7.6],
  [-0.344, 0.307, 119, 5.14],
  [0.244, 0.728, 128, 4.92],
  [0.006, 0.79, 94, 5.86],
  [-0.015, 1.135, 84, 5.86],
] as const;

export function animateRocks(field: HTMLDivElement) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const nodes = Array.from(field.children) as HTMLDivElement[];
  // 同一批 CSS 动画同时开始。负延迟只决定各自的起点，不计入 currentTime。
  const clock = nodes[0].getAnimations()[0];
  const rocks = nodes.map((node, index) => {
    const canvas = node.querySelector('canvas');
    const renderer = canvas && createRenderer(canvas, index % 3);
    const layer = canvas && renderer ? canvas : node.querySelector('svg')!;
    return {
      node,
      layer,
      renderer,
      index,
      size: 0,
      lastDraw: -1,
      progress: 0,
      bend: 0,
      sway: 0,
      velocity: 0,
      offset: 0,
    };
  });

  let width = 0,
    height = 0;
  let frame = 0,
    lastTime = 0,
    time = 0;
  let pointer: PointerEvent | undefined;

  function measure() {
    if (motion.matches) return;
    if (width === field.clientWidth && height === field.clientHeight) return;
    width = field.clientWidth;
    height = field.clientHeight;
    for (const rock of rocks) {
      rock.size = rock.node.offsetWidth;
      rock.lastDraw = -1;
    }
  }

  function tick(now: number) {
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
    lastTime = now;
    time += dt;
    const drag = 1 - Math.exp(-dt * 10);
    const t = Number(clock?.currentTime ?? now) / 1000;
    // 第一帧与 SVG 同姿态。即使脚本晚到，也从零角度平滑转入当前轨道。
    const u = Math.min(1, time / 1.1);
    const blend = u * u * (3 - 2 * u);
    // 先按高度筛选，只读鼠标附近的 CSS 轨道，统一在下一轮写入位移。
    for (const rock of rocks) {
      const { node, renderer, size, index: i } = rock;
      const [lane, y, , period] = tracks[i];
      const phase = (1.18 - y) / 1.36 + t / period;
      const progress = (phase % 1) - 0.5;
      // 只有整块石头离开视口、从底部开始下一轮时才重置横移。
      if (progress < rock.progress) rock.offset = rock.velocity = 0;
      rock.progress = progress;
      rock.bend = Math.exp(-((rock.progress * 6) ** 2));
      rock.sway = renderer
        ? Math.sin(t * 0.86 + i * 3.8) *
          Math.min(22.8, width * 0.021) *
          (1 - rock.bend)
        : 0;

      let push = 0;
      if (pointer) {
        const radius = 72 + size * 0.6;
        const dy = height * (0.5 - progress * 1.36) - pointer.clientY;
        if (Math.abs(dy) < radius) {
          const rect = node.getBoundingClientRect();
          const dx =
            rect.left +
            rect.width / 2 +
            (rock.sway + rock.offset) * blend -
            pointer.clientX;
          const weight = Math.max(
            0,
            1 - (dx * dx + dy * dy) / (radius * radius),
          );
          // 保持上浮速度，侧向绕开。正对石头中心时优先往屏幕内侧让。
          const side = Math.sign(dx) || -Math.sign(lane);
          push = side * (110 + size * 2) * weight * weight;
        }
      }
      // 只衰减横向速度，保留已经被推开的距离。
      rock.velocity += (push - rock.velocity) * drag;
      if (!push && Math.abs(rock.velocity) < 0.1) rock.velocity = 0;
      rock.offset += rock.velocity * dt;
    }

    for (const rock of rocks) {
      const { node, layer, renderer, size, progress, bend, index: i } = rock;
      if (Math.abs(progress) * 1.36 * height > height / 2 + size * 0.68)
        continue;
      const x = (rock.sway + rock.offset) * blend;
      if (x || layer.style.translate) layer.style.translate = x ? `${x}px` : '';

      // 只重绘可见的近景切面，上浮不受绘制帧率限制。
      if (!renderer || t - rock.lastDraw < 1 / 32) continue;
      const yaw =
        (i % 2 ? 1 : -1) * (1.65 * progress + 0.13 * Math.sin(t * 0.41 + i));
      const pitch = 0.27 * Math.sin(t * 0.59 + i * 2.8);
      const roll =
        Math.sign(tracks[i][0]) * 0.17 * bend +
        Math.sin(t * 0.46 + i) * 0.38 +
        rock.offset * 0.002;
      // 改画布尺寸会清空内容，放到绘制的同一帧，避免视口变化时闪白。
      if (rock.lastDraw < 0) renderer.resize();
      renderer.draw(yaw * blend, pitch * blend, roll * blend);
      if (rock.lastDraw < 0) node.dataset.painted = '';
      rock.lastDraw = t;
    }
    frame = requestAnimationFrame(tick);
  }

  function trackPointer(event: PointerEvent) {
    if (event.pointerType === 'mouse' && !motion.matches) pointer = event;
  }

  function resetPointer() {
    pointer = undefined;
  }

  function restore() {
    time = 0;
    resetPointer();
    for (const rock of rocks) {
      rock.lastDraw = -1;
      rock.offset = rock.velocity = 0;
      delete rock.node.dataset.painted;
      rock.layer.style.removeProperty('translate');
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    if (motion.matches) return restore();
    if (!document.hidden) {
      measure();
      frame = requestAnimationFrame(tick);
    }
  }

  const observer = new ResizeObserver(measure);
  observer.observe(field);
  window.addEventListener('pointermove', trackPointer);
  document.documentElement.addEventListener('pointerleave', resetPointer);
  window.addEventListener('blur', resetPointer);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  sync();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', trackPointer);
    document.documentElement.removeEventListener('pointerleave', resetPointer);
    window.removeEventListener('blur', resetPointer);
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    restore();
  };
}
