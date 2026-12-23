import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    // Eagerly optimize every React entry used by the app and lazy developer dialog.
    // A late discovery must not change the React module URL mid-session.
    noDiscovery: true,
    include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  },
});
