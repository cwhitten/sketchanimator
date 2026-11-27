// Renders icons/icon.svg to the PNG sizes the manifest and iOS need.
import { launch } from './browser.mjs';
import { readFile } from 'node:fs/promises';

const svg = await readFile(new URL('../icons/icon.svg', import.meta.url), 'utf8');
// Full-bleed variant (no rounded corners, art shrunk into the maskable safe zone).
const bleed = svg
  .replace('rx="112"', 'rx="0"')
  .replace('<g id="art">', '<g id="art" transform="translate(51.2 51.2) scale(.8)">');

const browser = await launch();
const page = await browser.newPage();
async function render(markup, size, out, transparent) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: new URL(`../icons/${out}`, import.meta.url).pathname, omitBackground: transparent });
  console.log('wrote', out);
}
await render(svg, 192, 'icon-192.png', true);
await render(svg, 512, 'icon-512.png', true);
await render(bleed, 512, 'icon-maskable-512.png', false);
await render(bleed, 180, 'apple-touch-icon.png', false);
await browser.close();
