import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    host: '0.0.0.0',
    port: 3200,
    proxy: {
      '/api': {
        target: 'http://192.168.5.117:8200',
        changeOrigin: true
      },
      '/ws': {
        target: 'ws://192.168.5.117:8200',
        ws: true
      }
    }
  }
})

