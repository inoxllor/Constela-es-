import { mountBase } from './base-ui.js';
import { PRACTICE_ONLY } from './site.js';
import { phrases, token } from './store.js';

const $ = (id) => document.getElementById(id);
if (!PRACTICE_ONLY && !token.get()) location.replace('/entrar');

const base = mountBase($('base'), { onChange: () => { $('message').textContent = ''; refresh(); } });
const refresh = () => { $('export').disabled = !phrases.all().length; };
refresh();
$('export').addEventListener('click', () => phrases.export());
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  $('file').value = '';
  if (!file) return;
  try {
    const n = await phrases.import(file);
    $('message').textContent = n === 1 ? 'Foi importada 1 frase.' : `Foram importadas ${n} frases.`;
    base.render();
    refresh();
  } catch (err) { $('message').textContent = err.message; }
});
addEventListener('storage', () => { base.render(); refresh(); });
