// Auditoria visual pelo Gemini das capturas dos testes no navegador (adaptado de sns-manager).
// Só aconselha: escreve no resumo da execução. As capturas têm só nomes e casos inventados.
// Uso: GEMINI_API_KEY=… node scripts/auditoria-visual.js pasta-das-capturas
import { appendFile, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { perguntar } from './revisao-ia.js';

// A quota gratuita é pequena: só os ecrãs em que um erro de imagem escaparia aos testes.
const ECRAS = ['campo-computador', 'campo-telemovel', 'cima-telemovel', 'olhar-telemovel', 'grupo-computador', 'livre-telemovel', 'caso-computador', 'comparar'];
const PEDIDO = `És auditor visual da interface de um site em português europeu, com um campo 3D onde figuras representam pessoas de uma família. Vês uma captura real.
Procura: figuras tapadas, cortadas ou sobrepostas; nomes ilegíveis ou por cima uns dos outros; contraste fraco; texto cortado; botões tapados ou pequenos no telemóvel; desalinhamentos.
Lista só problemas que se vejam na imagem, cada um com gravidade (Alta, Média ou Baixa), onde está e a correção mínima. Se não vires nenhum, escreve «Sem problemas visíveis.» Não interpretes a família nem o tema. No máximo 150 palavras.`;

const escrever = async (texto) => {
  console.log(texto);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${texto}\n\n`);
};

const pasta = process.argv[2] ?? 'capturas';
const escolhidas = (await readdir(pasta).catch(() => [])).filter((f) => ECRAS.some((e) => f === `${e}.png`)).sort();

await escrever('# Auditoria visual (Gemini)');
if (!process.env.GEMINI_API_KEY) await escrever('Sem o segredo `GEMINI_API_KEY`: auditoria não executada.');
else if (!escolhidas.length) await escrever('Não há capturas para ver.');
else {
  for (const f of escolhidas) {
    const data = (await readFile(join(pasta, f))).toString('base64');
    const r = await perguntar(PEDIDO, [{ text: `Captura: ${f}` }, { inline_data: { mime_type: 'image/png', data } }]);
    await escrever(`## ${f}\n${r.ok ? r.texto : `Indisponível: ${r.texto}`}`);
  }
}
