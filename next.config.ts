import configMDX from '@next/mdx';
import type { NextConfig } from 'next';
import createNextFileLoader from 'next-file-loader';

const withNextFileLoader = createNextFileLoader(
  [
    {
      test: /\.(mp4|webm|mkv|ogv|wmv|avi|mov|flv|m4v|3gp)$/i,
      outputPath: 'static/videos/[name].[hash:8].[ext]',
    },
    {
      test: /\.(mp3|wav|flac|ogg|aac|m4a|wma|ape)$/i,
      outputPath: 'static/audios/[name].[hash:8].[ext]',
    },
  ],
  { ignoreWarnings: true },
);

const withMDX = configMDX({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [['remark-gfm']],
    rehypePlugins: [['rehype-prism-plus']],
    remarkRehypeOptions: { footnoteLabel: '备注' },
  },
});

const nextConfig: NextConfig = {
  output: 'export',
  generateBuildId: () => 'mint-v2',
  images: { unoptimized: true },
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
  agentRules: false,
  experimental: { agentUpgrade: false },
  staticPageGenerationTimeout: 1000,
};

export default withMDX(withNextFileLoader(nextConfig));
