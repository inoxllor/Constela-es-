import { codeHash, newCode, sameCode } from './keys.js';

const CODE_HOURS = 24;
const HOUR = 60 * 60 * 1000;
const EPOCH_CACHE_MS = 60 * 1000;

/** Devolve o email em minúsculas, ou nada se não parecer um email. */
export function cleanEmail(raw) {
  const email = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@<>",;:\\()[\]]+@[^\s@<>",;:\\()[\]]+\.[a-z0-9-]{2,}$/.test(email) ? email : null;
}

/**
 * Contas de terapeuta: um email e um código gerado ao acaso, enviado para lá.
 * Só se guarda a impressão do código. Um código novo fica à espera até ser usado:
 * assim, quem pedir a recuperação da conta de outra pessoa não a deixa de fora.
 */
export function createAccounts({ store, mail, site, now = Date.now }) {
  const epochs = new Map();
  const remember = (account) => {
    if (epochs.size > 1000) epochs.clear();
    epochs.set(account.id, { epoch: account.epoch, at: now() });
    return { id: account.id, epoch: account.epoch };
  };

  return {
    /** Envia um código novo. Sem `create`, só a quem já tem conta. */
    async sendCode(email, { create = false } = {}) {
      const known = await store.find(email);
      if (!known && !create) return;
      const code = newCode();
      await store.offer(email, codeHash(code), now() + CODE_HOURS * HOUR);
      await mail({
        to: email,
        subject: 'O seu código de terapeuta',
        text: [
          'Olá,',
          `O seu código para entrar no Constelações é:\n\n${code}`,
          `Entre em ${site} com este email e este código, nas próximas ${CODE_HOURS} horas. A partir daí, passa a ser o seu código. Guarde-o.`,
          known?.codeHash ? 'Se já tinha um código, o anterior funciona até usar este.' : '',
          'Se não fez este pedido, ignore esta mensagem. Nada muda na sua conta.',
        ].filter(Boolean).join('\n\n'),
      });
    },

    /** Confirma o email e o código. Usar um código novo termina as entradas antigas. */
    async enter(email, code) {
      const account = await store.find(email);
      if (!account) return null;
      const hash = codeHash(code);
      if (account.offerHash && account.offerUntil > now() && sameCode(hash, account.offerHash)) {
        const next = await store.accept(email, hash);
        return next && remember(next);
      }
      return account.codeHash && sameCode(hash, account.codeHash) ? remember(account) : null;
    },

    async isCurrent(id, epoch) {
      let seen = epochs.get(id);
      if (!seen || now() - seen.at > EPOCH_CACHE_MS) {
        const account = await store.byId(id);
        if (!account) return false;
        remember(account);
        seen = epochs.get(id);
      }
      return seen.epoch === epoch;
    },
  };
}

/** Contas só em memória, para desenvolvimento e testes. */
export function memoryStore() {
  const list = new Map();
  const copy = (a) => (a ? { ...a } : null);
  return {
    async find(email) { return copy(list.get(email)); },
    async byId(id) { return copy([...list.values()].find((a) => a.id === id)); },
    async offer(email, offerHash, offerUntil) {
      list.set(email, { id: String(list.size + 1), codeHash: null, epoch: 0, ...list.get(email), offerHash, offerUntil });
    },
    async accept(email, hash) {
      const a = list.get(email);
      if (a?.offerHash !== hash) return null;
      Object.assign(a, { codeHash: hash, offerHash: null, offerUntil: 0, epoch: a.epoch + 1 });
      return copy(a);
    },
  };
}

/** Contas numa base de dados Postgres, que sobrevive aos reinícios do servidor. */
export async function postgresStore(url) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 15000 });
  pool.on('error', (err) => console.error('Base de dados:', err.message));
  let ready;
  const run = async (sql, values) => {
    ready ??= pool.query(`create table if not exists terapeutas (
      id bigint generated always as identity primary key,
      email text not null unique,
      code_hash text,
      offer_hash text,
      offer_until timestamptz,
      epoch integer not null default 0,
      created_at timestamptz not null default now()
    )`).catch((err) => { ready = null; throw err; });
    await ready;
    const { rows: [r] } = await pool.query(sql, values);
    return r ? {
      id: String(r.id), codeHash: r.code_hash, epoch: r.epoch,
      offerHash: r.offer_hash, offerUntil: r.offer_until?.getTime() ?? 0,
    } : null;
  };
  return {
    find: (email) => run('select * from terapeutas where email = $1', [email]),
    byId: (id) => run('select * from terapeutas where id = $1', [id]),
    offer: (email, hash, until) => run(`insert into terapeutas (email, offer_hash, offer_until) values ($1, $2, $3)
      on conflict (email) do update set offer_hash = excluded.offer_hash, offer_until = excluded.offer_until`, [email, hash, new Date(until)]),
    accept: (email, hash) => run(`update terapeutas set code_hash = offer_hash, offer_hash = null, offer_until = null, epoch = epoch + 1
      where email = $1 and offer_hash = $2 returning *`, [email, hash]),
    close: () => pool.end(),
  };
}

/** Envia pela Brevo, por HTTPS: o plano gratuito do Render não deixa sair SMTP. */
export function brevoMail({ key, from }, request = fetch) {
  return async ({ to, subject, text }) => {
    const res = await request('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'Constelações', email: from }, to: [{ email: to }], subject, textContent: text }),
      signal: AbortSignal.timeout(15000),
    });
    // A resposta de erro pode repetir o endereço: fica só o número.
    if (!res.ok) throw new Error(`A Brevo respondeu ${res.status}`);
  };
}

/** As contas ligam-se quando a base de dados e o email estão configurados. */
export async function accountsFromEnv(env) {
  if (!env.DATABASE_URL || !env.BREVO_API_KEY || !env.MAIL_FROM) return null;
  return createAccounts({
    store: await postgresStore(env.DATABASE_URL),
    mail: brevoMail({ key: env.BREVO_API_KEY, from: env.MAIL_FROM }),
    site: env.RENDER_EXTERNAL_URL || env.PUBLIC_URL || 'o site',
  });
}
