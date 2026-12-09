import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests/browser', use: { baseURL: 'http://127.0.0.1:3000', browserName: 'chromium' }, workers: 1, webServer: { command: 'npm run start', url: 'http://127.0.0.1:3000/api/config', reuseExistingServer: true, timeout: 180000 }, timeout: 60000 });
