
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx } from '@crxjs/vite-plugin';

const manifest = {
  manifest_version: 3,
  name: 'ReelVault',
  version: '1.0.0',
  description: 'Organize your saved Instagram Reels.',

  permissions: ['storage'],

  host_permissions: [
    'https://www.instagram.com/*',
    'https://*.cdninstagram.com/*',
    'https://*.fbcdn.net/*',
    'http://127.0.0.1:8000/*',
  ],

  content_security_policy: {
    extension_pages:
      "script-src 'self'; object-src 'self'; img-src 'self' data: https://*.cdninstagram.com https://*.fbcdn.net; connect-src 'self' http://127.0.0.1:8000;",
  },

  background: {
    service_worker: 'src/background.ts',
    type: 'module',
  },

  content_scripts: [
    {
      matches: ['https://www.instagram.com/*'],
      js: ['src/content/instagram.ts'],
      run_at: 'document_idle',
    },
  ],

  options_page: 'index.html',

  action: {
    default_title: 'Open ReelVault',
  },
};

export default defineConfig({
  plugins: [react(), crx({ manifest })],
});
