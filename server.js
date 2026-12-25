import { createApp } from './lib/app.js';

const app = createApp();
const port = await app.listen(Number(process.env.PORT) || 3000);
console.log(`Constelações em http://localhost:${port}`);

process.on('SIGTERM', () => app.close().then(() => process.exit(0)));
