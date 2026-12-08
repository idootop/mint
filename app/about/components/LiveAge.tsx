'use client';

import { useEffect, useState } from 'react';

const kBirthday = new Date(1999, 7 - 1, 14).getTime();
const kOneYear = 365 * 24 * 60 * 60 * 1000;

const getAge = () => (Date.now() - kBirthday) / kOneYear;

export function LiveAge() {
  const [age, setAge] = useState(getAge);

  useEffect(() => {
    const timer = setInterval(() => {
      setAge(getAge());
    }, 200);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return (
    <span
      style={{ fontVariantNumeric: 'tabular-nums' }}
      suppressHydrationWarning
    >
      {age.toFixed(12)}
    </span>
  );
}
