export function BilibiliVideo({
  bvid,
  style,
  autoplay = false,
}: {
  bvid?: string;
  autoplay?: boolean;
  style?: React.CSSProperties;
}) {
  const src = `//player.bilibili.com/player.html?isOutside=true&bvid=${bvid}&autoplay=${autoplay ? 1 : 0}`;
  return (
    // biome-ignore lint/a11y/useIframeTitle: just a video player, no need for title
    <iframe
      allowFullScreen={true}
      // @ts-expect-error
      border="0"
      frameBorder="no"
      framespacing="0"
      scrolling="no"
      src={src}
      style={{
        width: '100%',
        aspectRatio: 16 / 9,
        ...style,
      }}
    />
  );
}
