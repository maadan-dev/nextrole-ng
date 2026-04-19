import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import sitemap from 'vite-plugin-sitemap'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    sitemap({
      hostname: 'https://nextrole-ng.vercel.app',
      dynamicRoutes: ['/', '/tool'],
      // exclude admin just to be safe it doesn't get indexed by sitemap crawlers
      exclude: ['/admin'] 
    })
  ],
})
