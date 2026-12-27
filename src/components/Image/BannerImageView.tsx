import type { ComponentProps, CSSProperties } from 'react';

import { BaseImageView } from './BaseImageView';
import styles from './styles.module.css';

export const BannerImageView = (
  props: ComponentProps<typeof BaseImageView> & {
    outerStyle?: CSSProperties;
    innerStyle?: CSSProperties;
  },
) => {
  const { outerStyle, innerStyle, ...imgProps } = props;
  return (
    <div className={styles.outer} style={{ ...outerStyle }}>
      <div
        className={styles.inner}
        style={{ maxWidth: '960px', ...innerStyle }}
      >
        <BaseImageView
          {...imgProps}
          style={{
            maxHeight: '540px',
            ...imgProps.style,
          }}
        />
      </div>
    </div>
  );
};
