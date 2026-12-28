import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../lib/app.js';
import { memoryBookings } from '../../lib/marcacoes.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');

test('do horário do terapeuta à sessão marcada pelo cliente', { timeout: 90000 }, async (t) => {
  const sent = [];
  const booking = { store: memoryBookings(), mail: async (m) => { sent.push(m); }, site: '' };
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'teste' }, {}, { booking });
  const site = `http://localhost:${await app.listen(0)}`;
  booking.site = site;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  t.after(async () => { await browser.close(); await app.close(); });
  const errors = [];
  const open = async (options) => {
    const page = await (await browser.newContext({ timezoneId: 'Europe/Lisbon', ...options })).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    return page;
  };
  const shot = async (page, name, full = true) => { if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: full }); } };
  const phone = { ...devices['Pixel 7'], deviceScaleFactor: 1 };
  const client = await open(phone);
  const host = await open(phone);

  // Antes de abrir, o site não oferece marcações
  await client.goto(site);
  await client.waitForLoadState('networkidle');
  assert.equal(await client.isVisible('#book'), false);
  await client.goto(`${site}/marcar`);
  await client.waitForSelector('text=As marcações não estão abertas');

  await host.goto(`${site}/entrar`);
  await host.fill('#code', 'raizes');
  await host.tap('#submit');
  await host.tap('text=Agenda');
  await host.waitForSelector('#missing:visible');
  await host.fill('#name', 'Terapeuta de Exemplo');
  await host.fill('#bio', 'Trabalho com famílias desde 2010.');
  // Uma foto grande do telemóvel chega reduzida e não apaga o que está por guardar
  const big = Buffer.from(await host.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 3000, height: 4000 });
    const x = c.getContext('2d');
    x.fillStyle = '#8fa89b'; x.fillRect(0, 0, 3000, 4000);
    x.fillStyle = '#e9c9a8'; x.beginPath(); x.ellipse(1500, 1500, 650, 850, 0, 0, 7); x.fill();
    x.fillStyle = '#2f5552'; x.beginPath(); x.ellipse(1500, 4000, 1350, 1500, 0, 0, 7); x.fill();
    return c.toDataURL('image/png').split(',')[1];
  }), 'base64');
  await host.setInputFiles('#photoFile', { name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await host.waitForSelector('#photoError >> text=JPG ou PNG');
  const [chooser] = await Promise.all([host.waitForEvent('filechooser'), host.tap('#pickPhoto')]);
  await chooser.setFiles({ name: 'eu.png', mimeType: 'image/png', buffer: big });
  await host.waitForSelector('text=Foto guardada');
  await host.waitForFunction(() => document.getElementById('photo').naturalHeight === 800);
  assert.equal(await host.inputValue('#name'), 'Terapeuta de Exemplo');
  await host.check('#open');
  await host.waitForSelector('text=Tem alterações por guardar.');
  await host.tap('text=Atualizar definições');
  await host.waitForSelector('#saveState.wrong >> text=falta:');
  await host.fill('#contact', 'terapeuta@exemplo.pt');
  assert.equal(await host.inputValue('.service [name=price]'), '85');
  for (const d of [1, 2, 3, 4, 5]) await host.tap(`[data-day="${d}"] >> text=Acrescentar`);
  await host.selectOption('[data-day="1"] select >> nth=1', '19:00');
  await host.fill('#payment', 'MB WAY 900 000 000, até à véspera.');
  await host.fill('#policy', 'Sem custo até 24 horas antes.');
  await host.fill('#legalName', 'Exemplo, Lda.');
  await host.fill('#nif', '123456789');
  await host.tap('text=Atualizar definições');
  await host.waitForSelector('text=As marcações estão abertas no site.');
  // Volta mais tarde e muda uma definição: o botão está sempre à vista
  await host.reload();
  await host.tap('[data-tab=settings]');
  assert.equal(await host.innerText('#saveState'), '');
  await host.fill('#headline', 'Outro título');
  await host.waitForSelector('text=Tem alterações por guardar.');
  const bar = await host.locator('#save').boundingBox();
  assert.ok(bar.y >= 0 && bar.y + bar.height <= host.viewportSize().height, 'sem ter de ir ao fundo da página');
  await shot(host, 'agenda-atualizar', false);
  await host.tap('text=Atualizar definições');
  await host.waitForSelector('text=As marcações estão abertas no site.');
  await host.tap('[data-day="6"] >> text=Acrescentar');
  await host.waitForSelector('text=Tem alterações por guardar.');
  await host.tap('[data-day="6"] >> text=Retirar');
  await host.waitForFunction(() => document.getElementById('saveState').textContent === '');
  await shot(host, 'agenda-definicoes');

  await client.goto(site);
  await client.waitForSelector('h1 >> text=Outro título');
  await client.waitForSelector('#offer >> text=Sessão individual');
  assert.match(await client.innerText('#services'), /85,00/);
  assert.match(await client.innerText('#legal'), /NIF 123456789/);
  const portrait = (page) => page.waitForFunction(() => document.querySelector('#therapist .portrait')?.naturalWidth === 600);
  await portrait(client);
  assert.match(await client.innerText('#therapist'), /Terapeuta de Exemplo[\s\S]*desde 2010/);
  await shot(client, 'site-inicio');
  await client.tap('#book a');
  await portrait(client);
  await client.tap('#therapist summary');
  assert.ok(await client.isVisible('text=Trabalho com famílias desde 2010.'));
  await client.tap('#days label >> nth=1');
  await client.tap('#hours label >> nth=0');
  await client.fill('#name', 'Ana Silva');
  await client.fill('#email', 'ana@exemplo.pt');
  await client.check('#consent');
  await shot(client, 'site-marcar');
  await client.tap('#send');
  await client.waitForSelector('text=Pedido enviado');
  await client.tap('#manage');
  await client.waitForSelector('text=À espera de confirmação');
  await portrait(client);
  await shot(client, 'marcacao');

  await host.reload();
  await host.waitForSelector('#list >> text=Ana Silva');
  await shot(host, 'agenda-pedido', false);
  await host.tap('text=Confirmar');
  await host.waitForSelector('text=O cliente recebeu o pagamento e a ligação por email.');
  await host.tap('text=Marcar como paga');
  await host.waitForSelector('text=Confirmada, paga');
  await shot(host, 'agenda-confirmada', false);

  // Os dois entram na mesma sessão a partir da marcação
  const link = /http\S+\/sessao#\S+/.exec(sent.at(-1).text)[0];
  await host.tap('text=Entrar na sessão');
  await host.waitForSelector('#lobbyForm');
  await host.tap('#enter');
  await host.tap('text=Entrar sem som');
  await client.goto(link);
  await client.fill('#lobby #name', 'Ana');
  await client.tap('#enter');
  assert.equal(await client.isVisible('#silent'), false, 'sem consentimento não se entra');
  await client.check('#consent');
  await shot(client, 'entrada-consentimento');
  await client.tap('#enter');
  await client.tap('text=Entrar sem som');
  await host.tap('#knock >> text=Autorizar');
  await client.waitForSelector('#session:not([hidden])');

  await host.goto(`${site}/agenda`);
  await host.tap('text=Consentimentos registados');
  await host.waitForSelector('#consents >> text=/^Ana, /');
  await shot(host, 'agenda-consentimentos');

  // Muda a hora: a sessão fica à espera de nova confirmação, com a mesma ligação
  await client.goto(/http\S+\/marcacao#\S+/.exec(sent[0].text)[0]);
  await client.waitForSelector('#state >> text=Confirmada');
  const [file] = await Promise.all([client.waitForEvent('download'), client.tap('#calendar')]);
  assert.equal(file.suggestedFilename(), 'sessao.ics');
  await client.tap('#change');
  await client.tap('#days label >> nth=2');
  await client.tap('#hours label >> nth=1');
  await client.waitForSelector('#summary >> text=Passa de');
  await shot(client, 'marcacao-mudar');
  await client.tap('#send');
  await client.waitForSelector('#state >> text=À espera de confirmação');
  await client.goto('about:blank');
  await client.goto(link);
  await client.tap('#enter');
  await client.tap('text=Entrar sem som');
  await client.waitForSelector('text=Esta sessão vai mudar de hora');
  await client.goto(/http\S+\/marcacao#\S+/.exec(sent[0].text)[0]);
  await client.tap('#cancel');
  await client.tap('#cancel');
  await client.waitForSelector('#state >> text=Cancelada.');
  await client.goto('about:blank');
  await client.goto(link);
  await client.tap('#enter');
  await client.tap('text=Entrar sem som');
  await client.waitForSelector('text=Esta sessão foi cancelada');
  await client.goto(`${site}/privacidade`);
  await client.waitForSelector('text=Exemplo, Lda., NIF 123456789');
  assert.deepEqual(errors, []);
});
