import { forwardRef } from 'react';

import { type BoxProps, getBoxProps } from '@/common/components/Box';

export type VideoProps = BoxProps &
  React.VideoHTMLAttributes<HTMLVideoElement> &
  Partial<{
    src: string;
    muted: boolean;
    autoPlay: boolean;
    loop: boolean;
    controls: boolean;
    playsInline: boolean;
    preload: 'none' | 'metadata' | 'auto';
  }>;

const Video = forwardRef((props: VideoProps, ref: any) => {
  const {
    src,
    muted = false,
    autoPlay = false,
    loop = false,
    controls = false,
    playsInline = false,
    poster,
    preload = autoPlay ? 'auto' : 'none',
    ...rest
  } = props;

  const boxProps = getBoxProps({
    width: '100%',
    height: 'auto',
    aspectRatio: 16 / 9,
    objectFit: 'contain',
    ...rest,
  });

  return (
    <video
      ref={ref}
      {...boxProps}
      autoPlay={autoPlay}
      controls={controls}
      loop={loop}
      muted={muted}
      playsInline={playsInline}
      poster={poster}
      preload={preload}
      src={src}
    />
  );
});

Video.displayName = 'Video';

export { Video };
