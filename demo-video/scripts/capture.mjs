// Drives the real VOICEOS app in Chrome and captures 2x screenshots for the demo video.
// Requires the app dev server: (in the project root) npm run dev  → http://127.0.0.1:5173
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.VOICEOS_URL ?? 'http://127.0.0.1:5173';
const OUT = fileURLToPath(new URL('../public/shots/', import.meta.url));
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(viewport = { width: 1920, height: 1080 }, scale = 2) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, colorScheme: 'dark', reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  return page;
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}${name}.jpg`, type: 'jpeg', quality: 92 });
  console.log('captured', name);
}

async function go(page, hash, wait = 1600) {
  await page.evaluate((h) => (location.hash = h), hash);
  await sleep(wait);
}

async function command(page, text, { submit = true, wait = 1800 } = {}) {
  const input = page.locator('#command-input');
  await input.click();
  await input.fill('');
  await input.pressSequentially(text, { delay: 8 });
  if (submit) {
    await input.press('Enter');
    await sleep(wait);
  }
}

const page = await newPage();
await page.goto(`${BASE}/#/`);
await page.evaluate(() => {
  Object.keys(localStorage).filter((k) => k.startsWith('voiceos:')).forEach((k) => localStorage.removeItem(k));
  localStorage.setItem('voiceos:v1:settings', JSON.stringify({ userName: 'Alex' }));
});
await page.reload();
await sleep(2500);
await shot(page, 'dashboard');

await page.locator('main').evaluate((m) => m.scrollTo({ top: 640 }));
await sleep(900);
await shot(page, 'dashboard_lower');
await page.locator('main').evaluate((m) => m.scrollTo({ top: 0 }));
await sleep(400);

// Voice-style command: typed with suggestions visible, then executed
await command(page, 'Create a project called Nexus', { submit: false });
await sleep(500);
await shot(page, 'cmd_nexus_typed');
await page.locator('#command-input').press('Enter');
await sleep(900);
await shot(page, 'cmd_nexus_done');

await go(page, '#/projects');
await shot(page, 'projects');
await go(page, '#/projects?status=active', 1200);
await shot(page, 'projects_active');

await go(page, '#/analytics?range=30d', 2200);
await shot(page, 'analytics');
await page.locator('main').evaluate((m) => m.scrollTo({ top: 620 }));
await sleep(1400);
await shot(page, 'analytics_lower');
await page.locator('main').evaluate((m) => m.scrollTo({ top: 0 }));
await go(page, '#/analytics?range=7d&category=workflow', 2200);
await shot(page, 'analytics_7d');

// Workflow from natural language — hide the AI panel so the canvas is larger
await go(page, '#/workflows', 1400);
await shot(page, 'workflows');
await command(page, 'Create a workflow that validates incoming data and routes invalid records for review', { submit: false });
await sleep(300);
await shot(page, 'cmd_workflow_typed');
await page.locator('#command-input').press('Enter');
await sleep(2200);
await page.getByRole('button', { name: 'Hide AI Core panel' }).click();
await page.getByRole('button', { name: 'Dismiss response' }).click().catch(() => {});
await sleep(600);
await page.getByRole('button', { name: 'Fit', exact: true }).click();
await sleep(800);
await shot(page, 'workflow_editor');
await page.getByRole('button', { name: 'Run simulation' }).click();
for (let i = 0; i < 9; i++) {
  await sleep(380);
  await shot(page, `workflow_sim_${i}`);
}
await sleep(1200);
await shot(page, 'workflow_sim_done');
// select the condition node to show inspector
await page.locator('.react-flow__node').filter({ hasText: 'Is record valid?' }).click();
await sleep(600);
await shot(page, 'workflow_inspector');
await page.getByRole('button', { name: 'Show AI Core panel' }).click();
await sleep(500);

// Data explorer
await go(page, '#/data', 1800);
await shot(page, 'data_table');
await go(page, '#/data?tab=quality', 2200);
await shot(page, 'data_quality');
await command(page, 'Show high-risk transactions', { wait: 2400 });
await shot(page, 'data_risk');
await page.locator('main').evaluate((m) => m.scrollTo({ top: 760 }));
await sleep(1400);
await shot(page, 'data_risk_lower');
await page.locator('main').evaluate((m) => m.scrollTo({ top: 0 }));

// Reports
await command(page, 'Generate an executive report for the last 30 days', { wait: 2000 });
await shot(page, 'reports');

// Help
await go(page, '#/help', 1400);
await shot(page, 'help');

// Back to dashboard after all activity (metrics updated)
await go(page, '#/', 2400);
await shot(page, 'dashboard_after');

// Mobile
const m = await newPage({ width: 390, height: 844 }, 3);
await m.goto(`${BASE}/#/`);
await sleep(2500);
await shot(m, 'mobile_dashboard');
await m.evaluate(() => (location.hash = '#/data?tab=risk'));
await sleep(2200);
await shot(m, 'mobile_risk');

await browser.close();
console.log('done');
