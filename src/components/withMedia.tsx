import type { ComponentType } from 'react';

import { isInternalAsset, resolveAssetURL } from '@/utils/assets';
import { queueMedia } from '@/utils/media';

// 统一在服务端处理本地资源。客户端只接收最终 URL、布局尺寸和占位信息。
export function withMedia<P extends { src?: string }>(
  Component: ComponentType<P>,
  prepare: (
    props: NoInfer<P> & { src: string },
  ) => Promise<Partial<P> | undefined>,
) {
  return async function PreparedMedia(props: P) {
    if (!props.src || !isInternalAsset(props.src))
      return <Component {...props} />;
    const input = { ...props, src: resolveAssetURL(props.src) };
    const media = /[?#]/.test(input.src)
      ? undefined
      : await queueMedia(() => prepare(input));
    return <Component {...input} {...media} />;
  };
}
