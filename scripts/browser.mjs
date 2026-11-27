// Launch Playwright's Chromium, falling back to an installed Edge/Chrome.
import { chromium } from 'playwright';
export async function launch(opts = {}) {
  for (const channel of [undefined, 'msedge', 'chrome']) {
    try { return await chromium.launch({ ...opts, channel }); } catch { /* try next */ }
  }
  throw new Error('No Chromium browser found. Run `npx playwright install chromium`.');
}
