/** Ligação à base Postgres, partilhada pelas contas e pelas marcações. */
export async function openDatabase(url) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 15000 });
  pool.on('error', (err) => console.error('Base de dados:', err.message));
  return pool;
}

/** Cria as tabelas na primeira consulta e volta a tentar se a base estiver em baixo. */
export function withTables(pool, sql) {
  let ready;
  return async (query, values) => {
    ready ??= pool.query(sql).catch((err) => { ready = null; throw err; });
    await ready;
    return (await pool.query(query, values)).rows;
  };
}
