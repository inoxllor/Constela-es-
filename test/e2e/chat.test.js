import test from 'node:test';
import assert from 'node:assert/strict';
import { startSession } from './apoio.js';

test('chat escrito e chamada noutra app', { timeout: 110000 }, async (t) => {
  const { host, guest, errors, shot, until, put } = await startSession(t);
  await put(host, 'Mãe', 640, 420, 0, -60);
  await host.keyboard.press('Escape');

  // O cliente escreve; o terapeuta é avisado e responde
  await guest.tap('#chatOpen');
  await guest.fill('#chatText', 'Não oiço nada');
  await guest.tap('#chatForm .primary');
  await host.waitForSelector('#toast >> text=Cliente: Não oiço nada');
  assert.equal(await host.innerText('#chatCount'), '1');
  await host.click('#chatOpen');
  assert.equal(await host.isVisible('#chatCount'), false);
  await host.fill('#chatText', '<b>Já vejo.</b> Vamos por outra app.');
  await host.keyboard.press('Enter');
  await guest.waitForSelector('#chatList >> text=<b>Já vejo.</b>');
  await shot(host, 'chat-computador');
  await shot(guest, 'chat-telemovel');

  // A chamada passa para outra app: microfone e câmara daqui ficam livres nos dois
  await host.click('#more');
  await host.click('#outside');
  await host.fill('#outsideUrl', 'uma coisa qualquer');
  await host.click('#outsideYes');
  await host.waitForSelector('#outsideNote >> text=Cole a ligação completa');
  await host.fill('#outsideUrl', 'https://meet.google.com/abc-defg-hij');
  await shot(host, 'outra-app-computador');
  await host.click('#outsideYes');
  for (const p of [host, guest]) {
    await p.waitForSelector('#outsideOpen:visible');
    assert.equal(await p.getAttribute('#outsideOpen', 'href'), 'https://meet.google.com/abc-defg-hij');
    await until(p, () => !document.body.classList.contains('self-cam') && !document.body.classList.contains('peer-cam'));
  }
  await shot(guest, 'outra-app-telemovel');
  await guest.tap('#field', { position: { x: 60, y: 300 } });
  assert.equal(await guest.isVisible('#chat'), false, 'tocar no campo fecha o chat no telemóvel');

  // Quem recarrega a página continua com a conversa e a ligação
  await guest.reload();
  await guest.fill('#name', 'Cliente');
  await guest.tap('text=Entrar na sessão');
  await guest.waitForSelector('#outsideOpen:visible');
  await guest.tap('#chatOpen');
  assert.equal(await guest.locator('#chatList li').count(), 2);

  // De volta à chamada desta página
  await host.click('#more');
  await host.click('#outside');
  await host.click('#outsideStop');
  await guest.waitForSelector('#outsideOpen', { state: 'hidden' });
  for (const p of [host, guest]) for (const k of ['audio', 'video']) await p.click(`.dock [data-media=${k}]`);
  for (const p of [host, guest]) await p.waitForSelector('body.peer-cam', { state: 'attached', timeout: 30000 });
  assert.deepEqual(errors, []);
});
