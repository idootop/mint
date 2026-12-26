import type { BoxProps } from '@/common/components/Box';

import { getIconProps } from '.';

export function IconGithub(p: BoxProps) {
  const props = getIconProps(p);
  return (
    <svg
      {...props}
      aria-label="GitHub"
      fill="var(--foreground)"
      role="img"
      stroke="none"
      viewBox="0 0 512 512"
    >
      <circle cx="256" cy="256" r="256" />
      <path
        d="M320 504a256 256 0 0 1-128 0v-53c-72 16-87-35-87-35q-12-31-29-39-23-16 2-16 26 2 40 27 23 40 75 22 2-17 16-35C152 368 92 346 92 244q0-43 26-71-10-32 2-70 22-7 72 28 64-19 128 0 49-35 71-28 13 38 3 70 26 28 26 71c0 102-60 124-118 131q18 16 18 49Z"
        fill="var(--background)"
      />
    </svg>
  );
}
