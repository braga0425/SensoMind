import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // o campo "exports" do pacote não expõe ./wasm/*; o alias aponta direto
      // para os arquivos, permitindo importá-los com ?url no worker
      '@mediapipe-wasm': path.resolve(
        import.meta.dirname,
        'node_modules/@mediapipe/tasks-vision/wasm',
      ),
    },
  },
  worker: {
    format: 'es',
  },
});
