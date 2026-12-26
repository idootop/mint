import '@/styles/reset.css';
import '@/styles/global.css';
import '@/styles/aspect-ratio.css';

import type { Viewport } from 'next';

import { Footer } from '@/layouts/Footer';
import { Header } from '@/layouts/Header';

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fff' },
    { media: '(prefers-color-scheme: dark)', color: '#111214' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function Layout({ children }) {
  return (
    <html lang="zh-CN">
      <body>
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
