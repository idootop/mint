import { forwardRef, type ReactNode } from 'react';

import { Video, type VideoProps } from '@/common/components/Video';

const BaseVideoView = forwardRef(
  (
    props: VideoProps & {
      alt?: string;
      videoOverlay?: ReactNode;
    },
    ref: any,
  ) => {
    const {
      alt,
      marginBottom = '16px',
      marginTop,
      videoOverlay,
      ...rest
    } = props;
    const video = (
      <Video className="center-box" ref={ref} {...rest} margin="0 auto" />
    );
    return (
      <>
        {marginTop && <span style={{ height: marginTop, display: 'block' }} />}
        {videoOverlay ? (
          <span style={{ display: 'block', position: 'relative' }}>
            {video}
            {videoOverlay}
          </span>
        ) : (
          video
        )}
        {alt && (
          <span className="center-label" style={{ margin: '0 auto' }}>
            {alt}
          </span>
        )}
        {marginBottom && (
          <span style={{ height: marginBottom, display: 'block' }} />
        )}
      </>
    );
  },
);

BaseVideoView.displayName = 'BaseVideoView';

export { BaseVideoView };
