import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

const proxy = {
  '/api': { target: 'http://localhost:4000', changeOrigin: true },
  // AI agent (agent/server.ts): runs on a laptop / Trust server, never on the phone.
  '/agent': { target: process.env.AGENT_URL ?? 'http://localhost:4100', changeOrigin: true },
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
})
