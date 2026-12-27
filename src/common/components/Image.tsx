'use client';

import NextImage from 'next/image';
import { forwardRef, type ReactNode, useState } from 'react';

import { isEmpty, isNumber } from '../utils/is';
import { type BoxProps, getBoxProps, getBoxStyle } from './Box';

export interface ImageProps extends BoxProps {
  src: string;
  avifSrc?: string;
  alt?: string;
  onError?: ReactNode;
  placeholder?: string;
  blurDataURL?: string;
}

const imgLoader = (p: { src: string }) => p.src;

// CSS 可以用 auto 或百分比缩放，原生宽高属性仍需保留图片的像素尺寸。
const getImageDimension = (value: unknown, styleValue: unknown) => {
  if (isNumber(value)) {
    return value;
  }
  return isNumber(styleValue) ? styleValue : 0;
};

const Image = forwardRef<HTMLImageElement, ImageProps>((props, ref) => {
  const { avifSrc, ...imageProps } = props;
  const { src, alt = '', onError } = imageProps;
  const [failedAvif, setFailedAvif] = useState<string>();
  const useAvif = avifSrc && failedAvif !== avifSrc;
  const [failedSrc, setFailedSrc] = useState<string>();

  const boxProps = getBoxProps({
    ...imageProps,
    width: props.width ?? 'auto',
    height: props.height ?? 'auto',
    style: {
      ...props.style,
      objectFit: 'cover',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: getBoxStyle(props, 'display', 'block'),
    },
    includes: ['placeholder', 'blurDataURL'],
    excludes: ['alt', 'src', 'onError', 'loading', 'fetchPriority'],
  });
  const width = getImageDimension(props.width, boxProps.style.width);
  const height = getImageDimension(props.height, boxProps.style.height);

  if (isEmpty(src) || failedSrc === src) {
    if (onError !== undefined) return onError;
    // 用 viewBox 保留图片的固有比例，避免普通 span 在表格里撑宽列。
    const viewBox = width && height ? `0 0 ${width} ${height}` : undefined;
    const Placeholder = viewBox ? 'svg' : 'span';
    return (
      <Placeholder
        aria-hidden={!alt}
        aria-label={alt || undefined}
        className={boxProps.className}
        id={boxProps.id}
        role="img"
        style={boxProps.style}
        viewBox={viewBox}
      />
    );
  }

  const image = (
    <NextImage
      ref={ref}
      {...boxProps}
      alt={alt}
      fetchPriority={props.fetchPriority}
      height={height}
      loader={imgLoader}
      loading={props.loading ?? 'lazy'}
      onError={(event) => {
        // 即使浏览器声明支持 AVIF，网络或解码失败时仍重试一次回退图。
        if (useAvif && event.currentTarget.currentSrc.endsWith(avifSrc)) {
          setFailedAvif(avifSrc);
        } else {
          setFailedSrc(src);
        }
      }}
      onLoad={failedSrc ? () => setFailedSrc(undefined) : undefined}
      src={src}
      unoptimized
      width={width}
    />
  );
  return useAvif ? (
    <picture>
      <source srcSet={avifSrc} type="image/avif" />
      {image}
    </picture>
  ) : (
    image
  );
});

Image.displayName = 'Image';

export { Image };
