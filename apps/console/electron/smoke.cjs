// Scripted smoke run: SETFLOW_SMOKE=<dir> electron . — syncs the first service, puts a slide live,
// opens the output window, saves screenshots to <dir>, then quits. Used to check the console end to end.
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = function smoke(win, getOutput, dir) {
  const click = (text) =>
    win.webContents.executeJavaScript(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true; })()`,
    );
  // Screenshots fail while the screen is locked; log that and carry on so the steps still run.
  const shot = async (w, name) => {
    try {
      fs.writeFileSync(path.join(dir, name), (await w.capturePage()).toPNG());
    } catch (error) {
      log(`no screenshot ${name}: ${error.message}`);
    }
  };
  const log = (line) => fs.appendFileSync(path.join(dir, 'smoke.log'), `${line}\n`);

  win.webContents.on('console-message', (e) => log(`console: ${e.message ?? e}`));
  win.webContents.once('did-finish-load', async () => {
    try {
      fs.mkdirSync(dir, { recursive: true });
      await wait(2500);
      await shot(win, '1-services.png');
      log(`sync clicked: ${(await click('Sync')) || (await click('Sync again')) || (await click('Run'))}`);
      await wait(4000);
      log(`first slide: ${await win.webContents.executeJavaScript(`(() => { const b = document.querySelector('[aria-label="Slide 1"]'); b?.click(); return Boolean(b); })()`)}`);
      await wait(500);
      await win.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))`);
      await wait(500);
      // Search the synced library for a requested song and add it to the order.
      log(`songs tab: ${await click('Songs')}`);
      log(`searched: ${await win.webContents.executeJavaScript(`(() => {
        const input = document.querySelector('input[aria-label="Search songs"]');
        if (!input) return false;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'fount');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      })()`)}`);
      await wait(300);
      log(`added: ${await win.webContents.executeJavaScript(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('+ Add')); b?.click(); return b?.textContent ?? false; })()`)}`);
      await wait(500);
      log(`order: ${await win.webContents.executeJavaScript(`[...document.querySelectorAll('nav[aria-label="Running order"] li')].map((li) => li.innerText.replace(/\\s+/g, ' ')).join(' | ')`)}`);
      await win.webContents.executeJavaScript(`document.querySelector('[aria-label="Slide 1"]')?.click()`);
      log(`live: ${await win.webContents.executeJavaScript(`document.querySelector('[aria-label="LIVE"]')?.innerText.replace(/\\s+/g, ' ')`)}`);
      await wait(500);
      await shot(win, '2-operator.png');
      log(`output opened: ${await click('Projector off')}`);
      await wait(2500);
      const output = getOutput();
      if (output) await shot(output, '3-output.png');
      log('done');
    } catch (error) {
      log(`error: ${error.stack}`);
    }
    app.quit();
  });
};
