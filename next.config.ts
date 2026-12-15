import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Os testes e2e usam outra pasta de build para não colidir com o servidor de desenvolvimento.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
