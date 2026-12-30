// Só no GitHub Pages: guarda o site no aparelho e oferece a instalação.
const box = document.getElementById('install');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Sem cópia para usar sem rede:', err));

let offer = null;
addEventListener('beforeinstallprompt', (e) => {
  if (!box) return;
  e.preventDefault();
  offer = e;
  box.hidden = false;
  document.getElementById('installHelp').hidden = true;
});
box?.addEventListener('click', async () => {
  box.hidden = true;
  await offer.prompt();
});
addEventListener('appinstalled', () => { document.getElementById('offline')?.remove(); });
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) document.getElementById('offline')?.remove();
