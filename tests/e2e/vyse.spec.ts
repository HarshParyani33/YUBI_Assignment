import fs from 'fs';
import path from 'path';
import { expect, test } from '@playwright/test';

const SHOT_DIR = path.resolve(process.cwd(), 'artifacts', 'screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

test('VYSE full E2E: public landing, auth, all workspace views, light/dark modes, and responsive screenshots', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.setViewportSize({ width: 1440, height: 900 });

  // 1. Public Landing Page accessible without login (default light mode)
  await page.goto('/');
  await expect(page).toHaveTitle(/VYSE — Multi-Agent Portfolio Management/);
  await expect(
    page.getByText('Smarter Portfolio Management. Stronger Financial Discipline.')
  ).toBeVisible();
  await expect(page.getByText('What is Portfolio Management?')).toBeVisible();
  await expect(page.getByText('Six Specialized Agents. Deterministic Execution.')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '01-landing-light-1440.png'), fullPage: true });

  // Protected route redirects unauthenticated users to /login
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login/);
  await page.screenshot({ path: path.join(SHOT_DIR, '02-login-light-1440.png'), fullPage: true });

  // Registration page renders cleanly
  await page.goto('/register');
  await expect(page.getByText('Create analyst account')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '03-register-light-1440.png'), fullPage: true });

  // Demo login flow
  await page.goto('/login');
  await page.getByRole('button', { name: 'Try VYSE Demo Account' }).click();
  await expect(page).toHaveURL(/\/app/);
  await expect(page.getByRole('heading', { name: 'Executive Dashboard' })).toBeVisible();
  await expect(page.getByText('VYSE Demo', { exact: true })).toBeVisible();
  const cookiesAfterDemo = await page.context().cookies();
  console.log('[E2E cookies after demo]', cookiesAfterDemo.map((c) => ({ name: c.name, path: c.path, secure: c.secure })));

  // 2. Executive Dashboard + run 1 simulation month for live populated charts/tables
  await page.getByRole('button', { name: 'Advance +1 Month' }).click();
  await expect(page.getByText('Month 1 / 24')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '04-dashboard-light-1440.png'), fullPage: true });

  // 3. Client Directory (50 accounts)
  await page.getByRole('link', { name: 'Clients' }).click();
  await expect(page.getByText('Showing 50 accounts')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '05-clients-light-1440.png'), fullPage: true });

  // 4. Client Details + Compliance Probe (Blocked & Approved)
  await page.getByRole('link', { name: 'CLI-001' }).first().click();
  await expect(page.getByRole('heading', { name: /Client A — Eleanor Vance/ })).toBeVisible();
  await page.getByRole('button', { name: 'Submit Through Compliance Gate' }).click();
  await expect(page.getByText(/BLOCKED BY COMPLIANCE GATE/)).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '06-client-detail-light-1440.png'), fullPage: true });

  // 5. Portfolios & Rebalancing
  await page.getByRole('link', { name: 'Portfolios' }).click();
  await expect(page.getByRole('heading', { name: 'Portfolios & Rebalancing' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '07-portfolios-light-1440.png'), fullPage: true });

  // 6. Asset Universe
  await page.getByRole('link', { name: 'Asset Universe' }).click();
  await expect(page.getByRole('heading', { name: 'Simulated Asset Universe' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '08-assets-light-1440.png'), fullPage: true });

  // 7. Market Simulation Control
  await page.getByRole('link', { name: 'Market Simulation' }).click();
  await expect(page.getByRole('heading', { name: 'Market Simulation Control Centre' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '09-simulation-light-1440.png'), fullPage: true });

  // 8. Agent Activity Centre
  await page.getByRole('link', { name: 'Agent Activity' }).click();
  await expect(page.getByRole('heading', { name: 'Multi-Agent Activity Centre' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '10-agents-light-1440.png'), fullPage: true });

  // 9. Risk Analysis
  await page.getByRole('link', { name: 'Risk Analysis' }).click();
  await expect(page.getByRole('heading', { name: 'Risk Analysis' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '11-risk-light-1440.png'), fullPage: true });

  // 10. Compliance Centre
  await page.getByRole('link', { name: 'Compliance Centre' }).click();
  await expect(page.getByRole('heading', { name: 'Compliance & Policy Enforcement Centre' })).toBeVisible();
  await expect(page.getByText('Executed Breaches: 0')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '12-compliance-light-1440.png'), fullPage: true });

  // 11. Transaction History
  await page.getByRole('link', { name: 'Transaction History' }).click();
  await expect(page.getByRole('heading', { name: 'Transaction History' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '13-transactions-light-1440.png'), fullPage: true });

  // 12. Performance Analytics
  await page.getByRole('link', { name: 'Performance Analytics' }).click();
  await expect(page.getByRole('heading', { name: 'Performance Analytics' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '14-analytics-light-1440.png'), fullPage: true });

  // 13. Switch to Dark Mode and verify persistence across reload
  await page.getByRole('button', { name: 'Switch to Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page).toHaveURL(/\/app\/analytics/);
  await expect(page.getByRole('heading', { name: 'Performance Analytics' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '15-analytics-dark-1440.png'), fullPage: true });

  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'Executive Dashboard' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '16-dashboard-dark-1440.png'), fullPage: true });

  // 14. Responsive viewports: Laptop 1280, Tablet 768, Mobile 390
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: path.join(SHOT_DIR, '17-dashboard-laptop-1280.png'), fullPage: true });

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOT_DIR, '18-dashboard-tablet-768.png'), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await expect(page.getByRole('link', { name: 'Clients' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '19-mobile-drawer-390.png'), fullPage: false });
  await page.getByRole('link', { name: 'Clients' }).click();
  await expect(page.getByText('Showing 50 accounts')).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '20-clients-mobile-390.png'), fullPage: true });

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
