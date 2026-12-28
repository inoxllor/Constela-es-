import { legal, publicInfo } from './publico.js';

const info = await publicInfo();
legal(info);
if (info.open) document.getElementById('who').textContent = `${info.legalName}, NIF ${info.nif}.${info.address ? ` Morada: ${info.address}.` : ''} Contacto: ${info.contact}.`;
