import type { BoxProps } from '@/common/components/Box';

import { getIconProps } from '.';

export function IconLogo(p: BoxProps) {
  const props = getIconProps(p);
  return (
    <svg
      {...props}
      aria-label="首页"
      fill="#000"
      role="img"
      stroke="none"
      viewBox="0 0 460 460"
    >
      <path d="M0 0H460V460H0Z" fill="#3cbd51" />
      <circle cx="226" cy="171" fill="#fff" r="92" />
      <circle cx="234" cy="177" r="30" />
      <path d="M112 304 367 287Q283 381 263 389L159 354Q119 326 112 304" />
      <path
        d="M153 301l10 23 9-24m20-2 10 23 9-24m25-2 10 23 9-24m26-2 10 23 9-24"
        fill="#fff"
      />
      <path d="M159 354q22-19 105 34-15 9-25 7-43-13-80-41" fill="#c11d2c" />
    </svg>
  );
}
