// O texto da página de privacidade, dividido por secções para se poder mudar também no telemóvel.
import { ask } from './store.js';

const $ = (id) => document.getElementById(id);
let saved = null;

function section(title = '', body = '', open = false) {
  const box = $('privacySection').content.firstElementChild.cloneNode(true);
  const [name, text] = [box.querySelector('input'), box.querySelector('textarea')];
  const head = () => { box.querySelector('summary').textContent = name.value.trim() || 'Secção sem título'; };
  name.value = title;
  text.value = body;
  box.open = open;
  name.addEventListener('input', head);
  const remove = box.querySelector('.danger');
  // O segundo toque confirma.
  remove.addEventListener('click', () => {
    if (remove.dataset.sure) { box.remove(); return review(); }
    remove.dataset.sure = '1';
    remove.textContent = 'Retirar? Toque outra vez';
  });
  head();
  return box;
}

const parts = () => [...$('privacyParts').children].map((box) => [box.querySelector('input').value.trim(), box.querySelector('textarea').value.trim(), box]);
const collect = () => parts().map(([title, body]) => `## ${title}\n\n${body}`).join('\n\n');
const privacyChanged = () => saved !== null && collect() !== saved;

function state(text, wrong = false) {
  $('privacyState').textContent = text;
  $('privacyState').classList.toggle('wrong', wrong);
}
function review() { if (!$('privacySave').disabled) state(privacyChanged() ? 'Tem alterações por guardar.' : ''); }

function show({ text, changed }) {
  const [before, ...rest] = `\n${text}`.split(/\n## /);
  const list = rest.map((p) => { const [title, ...body] = p.split('\n'); return [title, body.join('\n').trim()]; });
  // Texto antes do primeiro título: não acontece ao guardar daqui, mas não se perde.
  if (before.trim()) list.unshift(['', before.trim()]);
  $('privacyParts').replaceChildren(...list.map(([title, body]) => section(title, body)));
  $('privacyRestore').hidden = !changed;
  delete $('privacyRestore').dataset.sure;
  $('privacyRestore').textContent = 'Repor o texto de origem';
  saved = collect();
}

/** @param leave o que fazer quando a entrada expirou */
export async function mountPrivacy(leave) {
  async function send(body, done) {
    $('privacySave').disabled = $('privacyRestore').disabled = true;
    state('A guardar…');
    const sent = collect();
    try {
      const now = await ask('/api/negocio/privacidade', body);
      // Quem continuou a escrever enquanto se guardava não perde o que escreveu.
      if (collect() === sent) {
        const open = parts().map(([, , box]) => box.open);
        show(now);
        if (!body.restore) parts().forEach(([, , box], i) => { box.open = !!open[i]; });
        state(done);
      } else {
        saved = sent;
        state('Guardado. Tem alterações mais recentes por guardar.');
      }
    } catch (err) {
      if (err.status === 401) { saved = null; return leave(); }
      state(err instanceof TypeError ? 'Sem ligação ao servidor. Nada se perdeu: tente de novo.' : err.message, true);
    }
    $('privacySave').disabled = $('privacyRestore').disabled = false;
  }

  $('privacy').addEventListener('input', review);
  $('privacyAdd').addEventListener('click', () => {
    const box = section('', '', true);
    $('privacyParts').append(box);
    box.querySelector('input').focus();
    review();
  });
  $('privacy').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('privacySave').disabled) return;
    const lacking = parts().find(([title, body]) => !title || !body);
    if (lacking) {
      const [title, , box] = lacking;
      box.open = true;
      box.querySelector(title ? 'textarea' : 'input').focus();
      return state(`Falta ${title ? 'o texto' : 'o título'} de uma secção. Escreva-o ou retire a secção.`, true);
    }
    send({ text: collect() }, 'Guardado. A página de privacidade já mostra este texto.');
  });
  $('privacyRestore').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (b.dataset.sure) return send({ restore: true }, 'Voltou o texto de origem.');
    b.dataset.sure = '1';
    b.textContent = 'Perde o seu texto. Toque outra vez';
  });
  addEventListener('beforeunload', (e) => { if (privacyChanged()) e.preventDefault(); });
  show(await ask('/api/negocio/privacidade'));
}
