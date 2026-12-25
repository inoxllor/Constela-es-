import { readFile } from 'node:fs/promises';
import { createApp } from './lib/app.js';
import { accountsFromEnv } from './lib/contas.js';

const access = JSON.parse(await readFile(new URL('./acesso.json', import.meta.url), 'utf8').catch(() => '{}'));

const app = createApp(process.env, access, { accounts: await accountsFromEnv(process.env) });
const port = await app.listen(Number(process.env.PORT) || 3000);
console.log(`Constelações em http://localhost:${port}`);

process.on('SIGTERM', () => app.close().then(() => process.exit(0)));
