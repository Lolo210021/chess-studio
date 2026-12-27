import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    // Les recherches moteur et les bots humains peuvent dépasser 5 s sous charge.
    testTimeout: 120_000,
    // Les tests React (.test.tsx) sont autorisés au même titre que les tests
    // purs : tsconfig active déjà jsx: react-jsx, aucune dépendance en plus.
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
