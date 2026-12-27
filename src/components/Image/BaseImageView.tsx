import { Image, type ImageProps } from '@/common/components/Image';
import { isNotEmpty } from '@/common/utils/is';

export const BaseImageView = (
  props: ImageProps & {
    size?: number;
    width?: number;
    height?: number;
    pixelWidth?: number;
    intrinsicSize?: { width: number; height: number };
  },
) => {
  const {
    pixelWidth: _pixelWidth,
    intrinsicSize,
    src,
    alt = '',
    marginBottom = '16px',
    marginTop,
    ...restProps
  } = props;
  const width = props.size ?? props.width ?? 0;
  const height = props.size ?? props.height ?? 0;
  const aspectRatioStyle =
    width > 0 && height > 0
      ? {
          ...props.style,
          display: 'block',
          width: `${width}px`,
          maxWidth: '100%',
          '--aspect-ratio': width / height,
        }
      : undefined;

  return (
    src && (
      <>
        {marginTop && <span style={{ height: marginTop, display: 'block' }} />}
        {aspectRatioStyle ? (
          <span className="center-box" style={aspectRatioStyle}>
            <Image
              {...restProps}
              alt={alt}
              height="100%"
              src={src}
              width="100%"
            />
          </span>
        ) : (
          <Image
            {...restProps}
            {...intrinsicSize}
            alt={alt}
            className="center-box"
            src={src}
            style={{
              width: props.width ?? 'auto',
              height: 'auto',
              maxHeight: props.height,
              ...props.style,
            }}
          />
        )}
        {isNotEmpty(alt) && <span className="center-label">{alt}</span>}
        {marginBottom && (
          <span style={{ height: marginBottom, display: 'block' }} />
        )}
      </>
    )
  );
};
