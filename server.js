import { readFile } from 'node:fs/promises';
import { createApp } from './lib/app.js';
import { servicesFromEnv } from './lib/servicos.js';

const access = JSON.parse(await readFile(new URL('./acesso.json', import.meta.url), 'utf8').catch(() => '{}'));

const app = createApp(process.env, access, await servicesFromEnv(process.env));
const port = await app.listen(Number(process.env.PORT) || 3000);
console.log(`Constelações em http://localhost:${port}`);

process.on('SIGTERM', () => app.close().then(() => process.exit(0)));
