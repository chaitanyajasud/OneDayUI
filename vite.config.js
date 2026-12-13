
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5001';

  const proxyOptions = () => ({
    target: apiTarget,
    changeOrigin: true,
    configure(proxy) {
      proxy.on('proxyReq', (proxyRequest) =>
        proxyRequest.removeHeader('origin')
      );
    },
  });

  return {
    plugins: [react()],
    server: {
      host: '0.0.0.0',

      // Allow Cloudflare Tunnel hostname
      allowedHosts: [
        'cake-orbit-adapters-sperm.trycloudflare.com'
      ],

      proxy: {
        '/api': proxyOptions(),
        '/uploads': proxyOptions(),
      },
    },
  };
});
