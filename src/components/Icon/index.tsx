import { type BoxProps, getBoxProps } from '@/common/components/Box';

const kDefaultIconSize = '32px';

export function getIconProps(props: BoxProps) {
  const { size = kDefaultIconSize } = props;
  const boxProps = getBoxProps({
    ...props,
    style: { size, ...props.style },
  });
  return {
    fill: 'currentColor',
    stroke: 'currentColor',
    width: size,
    height: size,
    ...boxProps,
  };
}
