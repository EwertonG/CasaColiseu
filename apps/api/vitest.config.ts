import { defineConfig } from 'vitest/config';

export const DATABASE_URL_TESTE =
  process.env.DATABASE_URL_TESTE ?? 'postgresql://coliseu:coliseu@localhost:5433/casacoliseu_test';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./test/global-setup.ts'],
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: DATABASE_URL_TESTE,
      JWT_SECRET: 'segredo-so-para-testes-com-mais-de-32-caracteres',
      UPLOAD_DIR: 'uploads/test',
    },
    coverage: {
      provider: 'v8',
      reporter: [['text', { skipFull: false }], 'lcov', 'html', 'json-summary', 'json'],
      reportOnFailure: true,
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', 'src/types/**', 'src/generated/**'],
    },
  },
});
