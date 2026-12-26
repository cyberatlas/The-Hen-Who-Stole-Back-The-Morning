import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so one build works at the site root and in a preview folder.
  base: './',
  build: {
    chunkSizeWarningLimit: 1500,
    // The game, the page for looking at Maude, the page for hearing her steps, and a try of Chapter 2's ice and pie tins.
    rolldownOptions: { input: ['index.html', 'maude.html', 'steps.html', 'ice.html'] },
  },
});
