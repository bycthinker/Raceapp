// Explicit asynchronous database interface. Never silently fall back in production.
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';
export async function openDatabase(){
  if(process.env.DATABASE_URL){
    const pool=new Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:15000,idleTimeoutMillis:20000});
    pool.on('error',err=>console.error('Database pool error:',err.message));
    function wrap(client){
      return {
        async exec(sql){await client.query(sql);},
        async run(sql,...params){const r=await client.query(sql,params);return {changes:r.rowCount};},
        async get(sql,...params){return (await client.query(sql,params)).rows[0];},
        async all(sql,...params){return (await client.query(sql,params)).rows;}
      };
    }
    const db=wrap(pool);
    await db.exec('SELECT 1');
    return {...db,kind:'postgres',async transaction(fn){
      const client=await pool.connect();
      try{await client.query('BEGIN');const value=await fn(wrap(client));await client.query('COMMIT');return value;}
      catch(err){await client.query('ROLLBACK');throw err;}finally{client.release();}
    }};
  }
  if(process.env.RENDER==='true'||process.env.NODE_ENV==='production')throw new Error('DATABASE_URL must be configured for persistent production storage');
  const sqlite=new DatabaseSync(process.env.RACE_DATABASE||new URL('./race.sqlite',import.meta.url));
  sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
  // Serialize access to SQLite, including transactions across awaited operations.
  let tail=Promise.resolve();
  function serial(fn){const job=tail.then(fn);tail=job.catch(()=>{});return job;}
  const sqlFor=s=>s.replace(/\$\d+/g,'?');
  const raw={async exec(s){sqlite.exec(s);},async run(s,...p){return sqlite.prepare(sqlFor(s)).run(...p);},async get(s,...p){return sqlite.prepare(sqlFor(s)).get(...p);},async all(s,...p){return sqlite.prepare(sqlFor(s)).all(...p);}};
  return {kind:'sqlite',exec:s=>serial(()=>raw.exec(s)),run:(s,...p)=>serial(()=>raw.run(s,...p)),get:(s,...p)=>serial(()=>raw.get(s,...p)),all:(s,...p)=>serial(()=>raw.all(s,...p)),transaction:fn=>serial(async()=>{sqlite.exec('BEGIN IMMEDIATE');try{const v=await fn(raw);sqlite.exec('COMMIT');return v;}catch(e){sqlite.exec('ROLLBACK');throw e;}})};
}
