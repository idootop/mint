import Link from 'next/link';

import styles from './styles.module.css';

interface ListGroup {
  id?: string;
  title: string;
  items: {
    href: string;
    title: string;
    date: string;
    description?: string;
  }[];
}

export function GroupedList({ groups }: { groups: ListGroup[] }) {
  return (
    <main className={styles.page}>
      {groups.map(({ id, title, items }) => {
        if (!items.length) return null;
        return (
          <section className={styles.group} key={id ?? title}>
            <h2 className={styles.groupTitle} id={id}>
              {title}
            </h2>
            {items.map((item) => (
              <Link
                className={styles.item}
                href={item.href}
                key={item.href}
                prefetch={false}
              >
                <span className={item.description ? undefined : styles.row}>
                  <span className={styles.title}>{item.title}</span>
                  <span className={styles.date}>{item.date}</span>
                  {item.description && (
                    <>
                      <br />
                      <span className={styles.description}>
                        {item.description}
                      </span>
                    </>
                  )}
                </span>
              </Link>
            ))}
          </section>
        );
      })}
    </main>
  );
}
