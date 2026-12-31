import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works under https://<user>.github.io/<repo>/
  base: './',
  build: {
    rollupOptions: {
      input: { main: 'index.html', micSpike: 'spike/mic.html' },
    },
  },
});
