/**
 * The packages this project may depend on. A new one is a decision: read what it is and who
 * publishes it, then add it here in the same change. `approvedPackages.test.ts` fails on any
 * dependency in `package.json` that is not listed.
 */
export const APPROVED_DEPENDENCIES: readonly string[] = [
  '@reduxjs/toolkit',
  '@tailwindcss/vite',
  '@tanstack/react-query',
  '@tiptap/extension-image',
  '@tiptap/extension-table',
  '@tiptap/extension-text-align',
  '@tiptap/extension-text-style',
  '@tiptap/extension-youtube',
  '@tiptap/pm',
  '@tiptap/react',
  '@tiptap/starter-kit',
  'axios',
  'dompurify',
  'react',
  'react-dom',
  'react-letter',
  'react-redux',
  'react-router-dom',
  'tailwindcss',
  'yet-another-react-lightbox',
  'zod',
]

export const APPROVED_DEV_DEPENDENCIES: readonly string[] = [
  '@tanstack/react-query-devtools',
  '@testing-library/jest-dom',
  '@testing-library/react',
  '@testing-library/user-event',
  '@types/node',
  '@types/react',
  '@types/react-dom',
  '@vitejs/plugin-react',
  'jsdom',
  'oxlint',
  'prettier',
  'prettier-plugin-tailwindcss',
  'typescript',
  'vite',
  'vitest',
]
