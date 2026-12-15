import { defineConfig, devices } from '@playwright/test';

/** E2E testai paleidžia API ir svetainę atskirais prievadais su atskira DB. */
const E2E_DB = process.env.E2E_DATABASE_URL ?? 'postgres://priduotitara:priduotitara@localhost:5432/priduotitara_e2e';
const API_PORT = 3101;
const WEB_PORT = 5174;

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: 'lt-LT',
    timezoneId: 'Europe/Vilnius',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'npm run dev --workspace=@priduotitara/api',
      url: `http://localhost:${API_PORT}/api/health`,
      env: { PORT: String(API_PORT), DATABASE_URL: E2E_DB, PAYOUT_DEBTOR_IBAN: 'LT121000011101001000', NODE_ENV: 'development' },
      reuseExistingServer: false,
    },
    {
      command: `npm run dev --workspace=@priduotitara/web -- --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
    },
  ],
});
