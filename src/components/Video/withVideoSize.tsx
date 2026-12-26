import type { ComponentType } from 'react';

import type { VideoProps } from '@/common/components/Video';
import { resolveAssetURL } from '@/utils/assets';
import { processVideo } from '@/utils/video';

// 在服务端预留尺寸，客户端仍可等进入视口后再设置 src。
export function withVideoSize<P extends VideoProps>(
  Component: ComponentType<P>,
) {
  return async function VideoWithSize(props: P) {
    const src = props.src && resolveAssetURL(props.src);
    const size = await processVideo(src);
    const dimensions = size && {
      width: size.width,
      aspectRatio: size.width / size.height,
    };

    return <Component {...dimensions} {...props} src={src} />;
  };
}
