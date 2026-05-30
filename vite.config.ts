import { defineConfig } from 'vite'

const polymarketEndpoints = {
  gamma: 'https://gamma-api.polymarket.com',
  data: 'https://data-api.polymarket.com',
  clob: 'https://clob.polymarket.com',
}

export default defineConfig({
  server: {
    port: 3000,
    proxy: {
      '/api/polymarket/gamma': {
        target: polymarketEndpoints.gamma,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/polymarket\/gamma/, ''),
      },
      '/api/polymarket/data': {
        target: polymarketEndpoints.data,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/polymarket\/data/, ''),
      },
      '/api/polymarket/clob': {
        target: polymarketEndpoints.clob,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/polymarket\/clob/, ''),
      },
      '/api/kalshi': {
        target: 'https://api.elections.kalshi.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/kalshi/, ''),
      },
      '/api/opinion': {
        target: 'https://proxy.opinion.trade:8443',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\/opinion/, '/api/bsc/api/v2'),
      },
    }
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ['phaser']
        }
      }
    }
  }
})
