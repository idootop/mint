import { useEffect, useRef } from 'react';

import { hellos } from './hello';
import styles from './styles.module.css';

export function Hello() {
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const segmenter = Intl.Segmenter ? new Intl.Segmenter() : null;
    const split = (word: string) =>
      segmenter
        ? Array.from(segmenter.segment(word), (item) => item.segment)
        : Array.from(word);
    const text = label.current!;
    let timer: number;

    const start = () => {
      window.clearTimeout(timer);
      // 先显示完整的「你好」，脚本到达后再从停留和回删开始。
      text.textContent = hellos[0];
      if (motion.matches || document.hidden) return;
      let index = 0;
      let letters = split(hellos[0]);
      let length = letters.length;
      let deleting = true;
      const type = () => {
        length += deleting ? -1 : 1;
        text.textContent = letters.slice(0, length).join('');
        let delay = deleting ? 50 : 150;
        if (!length) {
          index = (index + 1) % hellos.length;
          letters = split(hellos[index]);
          deleting = false;
          delay = 200;
        } else if (length === letters.length) {
          deleting = true;
          delay = 1120;
        }
        timer = window.setTimeout(type, delay);
      };
      timer = window.setTimeout(type, 1350);
    };
    start();
    motion.addEventListener('change', start);
    document.addEventListener('visibilitychange', start);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener('change', start);
      document.removeEventListener('visibilitychange', start);
    };
  }, []);

  return (
    <h1 aria-label={hellos[0]} className={styles.hello}>
      <span dir="auto" ref={label}>
        {hellos[0]}
      </span>
    </h1>
  );
}
