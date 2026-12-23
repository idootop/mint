import { faceGray, meshes } from './geometry';

// 轮廓顶点排在最前面。先铺实心底色，避免 SVG 在相邻切面的接缝处漏光。
const shapes = meshes.map(({ vertices, faces, rim }, index) => {
  const point = ([x, y]: number[]) => `${x} ${y}`;
  const outline = `M${vertices.slice(0, rim).map(point).join(' ')}`;
  return (
    <symbol
      id={`rock-${index + 1}`}
      key={outline}
      overflow="visible"
      strokeLinejoin="round"
      strokeWidth=".1"
      viewBox="0 0 9 9"
    >
      <path d={outline} fill="#333" />
      {faces.map(([i, j, k]) => {
        const a = vertices[i],
          b = vertices[j],
          c = vertices[k];
        const gray = faceGray(a, b, c);
        if (!gray) return null;
        const d = `M${point(a)} ${point(b)} ${point(c)}Z`;
        const color = `#${gray.toString(16).repeat(3)}`;
        return <path d={d} fill={color} key={d} stroke={color} />;
      })}
    </symbol>
  );
});

export function RockShapes() {
  return (
    <svg aria-hidden="true" height="0" width="0">
      {shapes}
    </svg>
  );
}
