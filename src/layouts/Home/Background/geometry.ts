type Triple = [number, number, number];
type Mesh = { rim: number; vertices: Triple[]; faces: Triple[] };

// 前两维沿用 SVG 的 0..9 坐标，第三维是深度。每组三个索引按一致的绕序定义一个切面。
// 转角范围内始终背向镜头的面已在建模时省略。
export const meshes: Mesh[] = [
  {
    rim: 6,
    vertices: [
      [0, 5, 4],
      [3, 0, 3],
      [8, 0, 5],
      [9, 5, 6],
      [7, 9, 4],
      [3, 8, 3],
      [3, 4, 8],
      [7, 2, 7],
      [6, 8, 7],
      [5, 4, 1],
      [2, 6, 2],
    ],
    faces: [
      [6, 0, 1],
      [1, 0, 10],
      [5, 0, 8],
      [10, 0, 5],
      [8, 0, 6],
      [6, 1, 2],
      [7, 2, 3],
      [3, 2, 9],
      [6, 2, 7],
      [8, 3, 4],
      [4, 3, 9],
      [7, 3, 8],
      [8, 4, 5],
      [8, 6, 7],
    ],
  },
  {
    rim: 6,
    vertices: [
      [1, 0, 5],
      [7, 1, 3],
      [9, 5, 4],
      [6, 9, 4],
      [2, 9, 3],
      [0, 6, 5],
      [2, 4, 8],
      [7, 7, 8],
      [4, 3, 1],
      [3, 6, 1],
    ],
    faces: [
      [6, 0, 1],
      [5, 0, 6],
      [9, 0, 5],
      [8, 0, 9],
      [7, 1, 2],
      [6, 1, 7],
      [7, 2, 3],
      [3, 2, 9],
      [7, 3, 4],
      [7, 4, 5],
      [5, 4, 9],
      [7, 5, 6],
    ],
  },
  {
    rim: 7,
    vertices: [
      [0, 4, 4],
      [5, 0, 4],
      [8, 3, 4],
      [9, 7, 4],
      [8, 9, 3],
      [2, 9, 4],
      [0, 7, 6],
      [4, 3, 8],
      [7, 6, 7],
      [5, 4, 1],
      [2, 7, 2],
    ],
    faces: [
      [7, 0, 1],
      [1, 0, 9],
      [6, 0, 7],
      [10, 0, 6],
      [7, 1, 2],
      [2, 1, 9],
      [8, 2, 3],
      [3, 2, 9],
      [7, 2, 8],
      [8, 3, 4],
      [4, 3, 9],
      [8, 4, 5],
      [8, 5, 6],
      [6, 5, 10],
      [8, 6, 7],
    ],
  },
];

// SVG 用原始顶点，Canvas 用旋转后的顶点，共用背面剔除和光照。
export function faceGray(
  [x, y, z]: Triple,
  [x1, y1, z1]: Triple,
  [x2, y2, z2]: Triple,
) {
  const nz = (x1 - x) * (y2 - y) - (x2 - x) * (y1 - y);
  if (nz < 0.001) return 0;

  // 左上方主光和右侧补光都固定在屏幕空间。
  const nx = (y1 - y) * (z2 - z) - (y2 - y) * (z1 - z);
  const ny = (z1 - z) * (x2 - x) - (z2 - z) * (x1 - x);
  const length = Math.hypot(nx, ny, nz);
  const light = Math.max(0, (0.42 * nz - 0.53 * nx - 0.734 * ny) / length);
  const fill = Math.max(0, (nx + 0.42 * ny - 0.28 * nz) / length);
  return Math.round(
    44 - (11 * ny) / length + 92 * light ** 1.56 + 26 * fill * fill,
  );
}

export function createRenderer(canvas: HTMLCanvasElement, shape: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { vertices, faces, rim } = meshes[shape];
  const projected: Triple[] = vertices.map(() => [0, 0, 0]);

  const resize = () => {
    const pixels = Math.ceil(
      canvas.clientWidth * Math.min(2, Math.max(1.5, window.devicePixelRatio)),
    );
    canvas.width = canvas.height = pixels;
    // 画布比石头大 40%，为旋转后的尖角留出空间。
    const scale = pixels / (9 * 1.4);
    ctx.setTransform(scale, 0, 0, scale, pixels / 2, pixels / 2);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.1;
  };

  const draw = (yaw: number, pitch: number, roll: number) => {
    const a = Math.cos(yaw),
      b = Math.sin(yaw);
    const c = Math.cos(pitch),
      d = Math.sin(pitch);
    const e = Math.cos(roll),
      f = Math.sin(roll);

    for (let i = 0; i < vertices.length; i++) {
      const [x, y, z] = vertices[i];
      const rx = (x - 4.5) * a + (z - 4.5) * b;
      const rz = (z - 4.5) * a - (x - 4.5) * b;
      const ry = (y - 4.5) * c - rz * d;
      const point = projected[i];
      point[0] = rx * e - ry * f;
      point[1] = rx * f + ry * e;
      point[2] = (y - 4.5) * d + rz * c;
    }

    ctx.clearRect(-7, -7, 14, 14);
    // 和 SVG 一样先铺实心底色，再画切面。
    ctx.fillStyle = '#333';
    ctx.beginPath();
    for (let i = 0; i < rim; i++) ctx.lineTo(projected[i][0], projected[i][1]);
    ctx.fill();
    for (const [i, j, k] of faces) {
      const gray = faceGray(projected[i], projected[j], projected[k]);
      if (!gray) continue;
      const [x, y] = projected[i];
      const [x1, y1] = projected[j];
      const [x2, y2] = projected[k];
      ctx.fillStyle = ctx.strokeStyle = `rgb(${gray},${gray},${gray})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };
  return { resize, draw };
}
