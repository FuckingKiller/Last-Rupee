import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import path from 'node:path'
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'portable' ? [viteSingleFile()] : [])],
  resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
  build: { outDir: mode === 'portable' ? '../portable' : 'dist', chunkSizeWarningLimit: 2000 },
}))
