import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Solo en el modo "phone" (npm run phone): el servidor se abre a la red local
  // y las llamadas /api se reenvían a la API que corre en esta PC
  server:
    mode === 'phone'
      ? {
          host: true,
          port: 5173,
          strictPort: true,
          proxy: {
            '/api': {
              target: 'http://localhost:5000',
              changeOrigin: true
            }
          }
        }
      : {}
}))
