/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'


const proxy = {
  '/api': { target: 'http://localhost:4000', changeOrigin: true },

  // AI agent (RAG + LLM)
  '/agent': {
    target: process.env.AGENT_URL ?? 'http://localhost:4100',
    changeOrigin: true,
  },

  // Whisper voice service (Python FastAPI)
  '/voice': {
    target: 'http://localhost:8000',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/voice/, ''),
  },
}


export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Reasoning engine shared with the server and chatbot (rules + Bayesian network).
      '@engine': fileURLToPath(new URL('./shared/engine', import.meta.url)),
    },
  },
  server: { proxy },
  preview: { proxy },
  // src/voice/*.test.ts use Node's own test runner (npm run test:engine), not vitest.
  test: { exclude: ['**/node_modules/**', '**/dist/**', 'src/voice/**'] },
})
