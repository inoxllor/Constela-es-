// Liga as contas e as marcações quando a base de dados e o email estão configurados.
import { openDatabase } from './base-dados.js';
import { brevoMail, createAccounts, postgresStore } from './contas.js';
import { postgresBookings } from './marcacoes.js';

export async function servicesFromEnv(env) {
  if (!env.DATABASE_URL || !env.BREVO_API_KEY || !env.MAIL_FROM) return {};
  const pool = await openDatabase(env.DATABASE_URL);
  const mail = brevoMail({ key: env.BREVO_API_KEY, from: env.MAIL_FROM });
  const site = env.RENDER_EXTERNAL_URL || env.PUBLIC_URL || 'http://localhost:3000';
  return {
    accounts: createAccounts({ store: postgresStore(pool), mail, site: `${site}/entrar`, owner: env.OWNER_EMAIL }),
    booking: { store: postgresBookings(pool), mail, site },
  };
}
