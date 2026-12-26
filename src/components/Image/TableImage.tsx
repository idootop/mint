import { Image, type ImageProps } from '@/common/components/Image';
import { isNotEmpty } from '@/common/utils/is';
import { resolveAssetURL } from '@/utils/assets';
import { processImage } from '@/utils/image';

export const TableImage = async (
  _props: Omit<ImageProps, 'marginBottom' | 'marginTop'> & {
    size?: number;
    width?: number;
    height?: number;
  },
) => {
  const imageData = await processImage(_props.src);
  const props = { ..._props, ...imageData };
  const { src, alt = '', style, ...restProps } = props;

  return (
    src && (
      <>
        <Image
          {...restProps}
          alt={alt}
          src={resolveAssetURL(src)}
          style={{ height: 'auto', ...style }}
        />
        {isNotEmpty(alt) && <span className="center-label">{alt}</span>}
      </>
    )
  );
};
