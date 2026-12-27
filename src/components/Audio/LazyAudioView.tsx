'use client';

import type { AudioProps } from '@/common/components/Audio';
import { useIntersection } from '@/common/hooks/useIntersection';

import { BaseAudioView } from './BaseAudioView';

export const LazyAudioView = (props: AudioProps) => {
  const { intersectionRef, isIntersected } =
    useIntersection<HTMLAudioElement>();

  return (
    <BaseAudioView
      playsInline
      {...props}
      ref={intersectionRef}
      src={isIntersected ? props.src : undefined}
    />
  );
};
