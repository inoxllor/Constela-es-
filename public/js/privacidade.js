import { legal, publicInfo } from './publico.js';

const info = await publicInfo();
legal(info);
if (info.open) document.getElementById('who').textContent = `${`${info.legalName}${info.nif ? `, NIF ${info.nif}` : ''}`.replace(/\.$/, '')}.${info.address ? ` Morada: ${info.address}.` : ''} Contacto: ${info.contact}.`;
