import type { ComponentProps } from 'react';

import { getBoxProps } from '@/common/components/Box';
import type { ImageProps } from '@/common/components/Image';

import { BaseImageView } from './BaseImageView';

export const WrappedImageView = (
  props: ImageProps & {
    size?: number;
    width?: number;
    height?: number;
    image?: ComponentProps<typeof BaseImageView>;
  },
) => {
  const { src, alt, image, ...rest } = props;
  const boxProps = getBoxProps({
    ...rest,
    style: { margin: '0 auto', ...rest.style },
  });
  return (
    <div {...boxProps}>
      <BaseImageView alt={alt} src={src} {...image} />
    </div>
  );
};
