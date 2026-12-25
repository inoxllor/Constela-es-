import { writeFile } from 'node:fs/promises';
import { codeHash, newCode } from '../lib/keys.js';

const code = newCode();
await writeFile(new URL('../acesso.json', import.meta.url), `${JSON.stringify({ codeHash: codeHash(code) }, null, 2)}\n`);
console.log(`Código de terapeuta: ${code}`);
console.log('Guarde-o agora: não volta a ser mostrado. Publique o ficheiro acesso.json para o ativar.');
