'use client';

import NextImage from 'next/image';
import { forwardRef, type ReactNode, useState } from 'react';

import { isEmpty, isNumber } from '../utils/is';
import { type BoxProps, getBoxProps, getBoxStyle } from './Box';

export interface ImageProps extends BoxProps {
  src: string;
  alt?: string;
  onLoad?: ReactNode;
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

const Image = forwardRef((props: ImageProps, ref: any) => {
  const [isLoaded, setIsLoaded] = useState(true);
  const [isError, setIsError] = useState(false);

  const display = getBoxStyle(props, 'display', 'block');
  const boxProps = getBoxProps({
    ...props,
    width: props.width ?? 'auto',
    height: props.height ?? 'auto',
    style: {
      ...props.style,
      objectFit: 'cover',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: isLoaded && !isError ? display : 'none',
    },
    includes: ['placeholder', 'blurDataURL'],
    excludes: ['alt', 'src', 'onLoad', 'onError', 'loading', 'fetchPriority'],
  });

  const _placeholder = (
    <span
      {...boxProps}
      style={{
        ...boxProps.style,
        display: 'block',
      }}
    />
  );

  const {
    src,
    alt = '',
    onLoad = _placeholder,
    onError = _placeholder,
  } = props;

  if (isEmpty(src)) {
    return onError;
  }

  return (
    <>
      <NextImage
        ref={ref}
        {...boxProps}
        alt={alt}
        fetchPriority={props.fetchPriority}
        height={getImageDimension(props.height, boxProps.style.height)}
        loader={imgLoader}
        loading={props.loading ?? 'lazy'}
        onError={() => {
          setIsLoaded(true);
          setIsError(true);
        }}
        onLoad={() => {
          setIsLoaded(true);
          setIsError(false);
        }}
        src={src}
        unoptimized
        width={getImageDimension(props.width, boxProps.style.width)}
      />
      {!isLoaded ? onLoad : undefined}
      {isError ? onError : undefined}
    </>
  );
});

Image.displayName = 'Image';

export { Image };
