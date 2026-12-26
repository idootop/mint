'use client';

import type { VideoProps } from '@/common/components/Video';
import { useIntersection } from '@/common/hooks/useIntersection';

import { BaseVideo } from './BaseVideo';

export const LazyVideo = (props: VideoProps) => {
  const { intersectionRef, isIntersected } =
    useIntersection<HTMLVideoElement>();

  return (
    <BaseVideo
      {...props}
      ref={intersectionRef}
      src={isIntersected ? props.src : undefined}
    />
  );
};
