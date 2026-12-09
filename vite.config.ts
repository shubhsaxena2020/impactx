import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import agentHandler from './api/agent.ts'
import harnessHandler from './api/harness.ts'
import ttsHandler from './api/tts.ts'
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'sevasetu-agent-dev',
      configureServer(server) {
        if (process.env.NINEROUTER_API_KEY) {
          process.env.LLM_BASE_URL ??= 'http://127.0.0.1:20128/v1'
          process.env.LLM_API_KEY ??= process.env.NINEROUTER_API_KEY
          process.env.LLM_MODEL ??= 'cc/claude-sonnet-5-5'
        }
        server.middlewares.use('/api/agent', (req, res) => {
          void agentHandler(req, res)
        })
        server.middlewares.use('/api/harness', (req, res) => {
          void harnessHandler(req, res)
        })
        server.middlewares.use('/api/tts', (req, res) => {
          // Connect strips the mount path; the handler reads only the query string.
          void ttsHandler(req, res)
        })
      },
    },
  ],
  server: { port: 5180, strictPort: true },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { chunkSizeWarningLimit: 1200 },
})
