import { withMedia } from '@/components/withMedia';
import { bodyImageWidth, prepareImage } from '@/utils/image';

import { BannerImageView } from './BannerImageView';
import { BaseImageView } from './BaseImageView';
import { TableImageView } from './TableImageView';
import { WrappedImageView } from './WrappedImageView';

// MDX 和页面布局共用这些服务端入口。组件内部只组合展示层，避免重复处理。
export const BaseImage = withMedia(BaseImageView, prepareImage);
export const BannerImage = withMedia(BannerImageView, ({ src }) =>
  prepareImage({ src, pixelWidth: 1920 }),
);
export const TableImage = withMedia(TableImageView, ({ src, columns = 2 }) =>
  prepareImage({ src, pixelWidth: Math.ceil(1200 / columns) }),
);
export const WrappedImage = withMedia(
  WrappedImageView,
  async ({ src, style, maxWidth }) => ({
    // 外层容器保留作者设置的宽高，内部图片单独接收固有尺寸和占位信息。
    image: await prepareImage({
      src,
      pixelWidth: bodyImageWidth(style?.maxWidth ?? maxWidth),
    }),
  }),
);
