import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['react*', 'next*', 'mongoose', '@/server/*', '@/components/*'] },
      ],
    },
  },
  globalIgnores(['.next/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**', '.claude/**']),
])
