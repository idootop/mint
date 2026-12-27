import { Image, type ImageProps } from '@/common/components/Image';
import { isNotEmpty } from '@/common/utils/is';

export const TableImageView = (
  props: Omit<ImageProps, 'marginBottom' | 'marginTop'> & {
    columns?: 1 | 2 | 3 | 4;
    size?: number;
    width?: number;
    height?: number;
  },
) => {
  const { columns: _columns, src, alt = '', style, ...restProps } = props;

  return (
    src && (
      <>
        <Image
          {...restProps}
          alt={alt}
          src={src}
          style={{ height: 'auto', ...style }}
        />
        {isNotEmpty(alt) && <span className="center-label">{alt}</span>}
      </>
    )
  );
};
