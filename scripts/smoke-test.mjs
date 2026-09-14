// smoke test: abre o app com webcam falsa e coleta erros de console/página
import puppeteer from 'puppeteer-core';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = process.argv[3] ?? 'http://localhost:5173/';
const SHOT = process.argv[2] ?? 'smoke.png';

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--no-sandbox',
    '--window-size=1600,1000',
  ],
});

const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });

const consoleMessages = [];
const pageErrors = [];
page.on('console', (msg) => {
  if (['error', 'warning'].includes(msg.type())) {
    consoleMessages.push(`[${msg.type()}] ${msg.text()}`);
  }
});
page.on('pageerror', (err) => pageErrors.push(String(err)));

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });

// fecha o diálogo de privacidade, se aberto
await new Promise((r) => setTimeout(r, 2000));
const buttons = await page.$$('button');
for (const b of buttons) {
  const text = await b.evaluate((el) => el.textContent);
  if (text?.trim() === 'Entendi') {
    await b.click();
    break;
  }
}

// aguarda modelos carregarem e o pipeline rodar
await new Promise((r) => setTimeout(r, 20000));

const state = await page.evaluate(() => {
  const badges = [...document.querySelectorAll('header [data-slot="badge"], header span')]
    .map((el) => el.textContent?.trim())
    .filter(Boolean);
  const video = document.querySelector('video');
  return {
    title: document.title,
    badges: badges.slice(0, 12),
    videoReady: video ? video.readyState : -1,
    videoSize: video ? `${video.videoWidth}x${video.videoHeight}` : 'n/a',
    bodyHasLoading: document.body.innerText.includes('Carregando modelos'),
    bodyHasModelError: document.body.innerText.includes('Falha nos modelos'),
    emotionPanelText: document.body.innerText.includes('Nenhum rosto detectado'),
  };
});

await page.screenshot({ path: SHOT, fullPage: true });
await browser.close();

console.log(
  JSON.stringify({ state, pageErrors, consoleMessages: consoleMessages.slice(0, 20) }, null, 2),
);
