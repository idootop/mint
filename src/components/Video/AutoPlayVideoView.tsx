'use client';

import { useCallback, useEffect, useState } from 'react';

import type { VideoProps } from '@/common/components/Video';
import { useIntersection } from '@/common/hooks/useIntersection';

import { BaseVideoView } from './BaseVideoView';
import styles from './styles.module.css';

export const AutoPlayVideoView = ({
  lazy = true,
  autoPlay = true,
  src,
  onClick,
  onPlaying,
  ...props
}: VideoProps & { lazy?: boolean }) => {
  const { intersectionRef, isIntersected } = useIntersection<HTMLVideoElement>({
    enabled: lazy,
    threshold: 0.5,
  });
  const [blocked, setBlocked] = useState(false);
  const source = !lazy || isIntersected ? src : undefined;

  const play = useCallback(async () => {
    const video = intersectionRef.current;
    if (!video || !source) {
      return;
    }

    try {
      await video.play();
    } catch {
      // 切换视频后，忽略上一个播放请求的失败。
      if (
        video === intersectionRef.current &&
        video.getAttribute('src') === source &&
        video.paused
      ) {
        setBlocked(true);
      }
    }
  }, [intersectionRef, source]);

  useEffect(() => {
    setBlocked(false);
    if (autoPlay && source) {
      void play();
    }
  }, [autoPlay, source, play]);

  return (
    <BaseVideoView
      loop
      muted
      playsInline
      {...props}
      autoPlay={autoPlay}
      onClick={(event) => {
        onClick?.(event);
        if (blocked && !event.defaultPrevented) {
          void play();
        }
      }}
      onPlaying={(event) => {
        setBlocked(false);
        onPlaying?.(event);
      }}
      ref={intersectionRef}
      src={source}
      videoOverlay={
        <button
          aria-label="播放视频"
          className={styles.playButton}
          hidden={!blocked}
          onClick={play}
          type="button"
        >
          <svg aria-hidden="true" height="24" viewBox="0 0 24 24" width="24">
            <path
              d="M6 4.8a1 1 0 0 1 1.5-.86l12 7.2a1 1 0 0 1 0 1.72l-12 7.2A1 1 0 0 1 6 19.2z"
              fill="currentColor"
            />
          </svg>
        </button>
      }
    />
  );
};
