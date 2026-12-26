'use client';

import type { AudioProps } from '@/common/components/Audio';
import { useIntersection } from '@/common/hooks/useIntersection';

import { BaseAudio } from './BaseAudio';

export const LazyAudio = (props: AudioProps) => {
  const { intersectionRef, isIntersected } =
    useIntersection<HTMLAudioElement>();

  return (
    <BaseAudio
      playsInline
      {...props}
      ref={intersectionRef}
      src={isIntersected ? props.src : undefined}
    />
  );
};
