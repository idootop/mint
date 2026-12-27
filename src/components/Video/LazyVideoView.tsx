'use client';

import type { VideoProps } from '@/common/components/Video';
import { useIntersection } from '@/common/hooks/useIntersection';

import { BaseVideoView } from './BaseVideoView';

export const LazyVideoView = (props: VideoProps) => {
  const { intersectionRef, isIntersected } =
    useIntersection<HTMLVideoElement>();

  return (
    <BaseVideoView
      {...props}
      poster={isIntersected ? props.poster : undefined}
      ref={intersectionRef}
      src={isIntersected ? props.src : undefined}
    />
  );
};
