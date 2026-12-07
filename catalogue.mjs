import {circuitRotation} from './rotation.mjs';
import './atelier-core.js';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
export async function catalogue(db){
  await db.exec('CREATE TABLE IF NOT EXISTS circuits(id TEXT PRIMARY KEY, name TEXT NOT NULL, design TEXT NOT NULL)');
  const list=async()=> (await db.all("SELECT design FROM circuits WHERE id LIKE 'officiel-%' AND id <> 'officiel-3a97457b-1ea9-4fc7-8f54-9dd6d7931fe4' ORDER BY lower(name),id")).map(r=>JSON.parse(r.design));
  return {
    list,
    rotation:async()=>circuitRotation(await list()),
    get:async id=>{const r=await db.get('SELECT design FROM circuits WHERE id=$1',id);return r&&JSON.parse(r.design);},
    async importFile(file,tx=db){
      const design=RaceAtelier.fromFile(file);
      design.id='officiel-'+design.id.slice('perso-'.length);
      await tx.run('INSERT INTO circuits(id,name,design) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET name=excluded.name,design=excluded.design',design.id,design.name,JSON.stringify(design));
      return design;
    }
  };
}
export async function loadBundledCircuits(db,circuits,directory=new URL('./circuits/',import.meta.url)){
  await db.exec('CREATE TABLE IF NOT EXISTS bundled_circuits(file TEXT PRIMARY KEY,digest TEXT NOT NULL)');
  let files;
  try{files=await readdir(directory);}catch(e){if(e.code==='ENOENT')return;throw e;}
  for(const name of files.filter(n=>n.toLowerCase().endsWith('.json')).sort()){
    try{
      const contents=await readFile(new URL(encodeURIComponent(name),directory),'utf8');
      const digest=createHash('sha256').update(contents).digest('hex');
      if((await db.get('SELECT digest FROM bundled_circuits WHERE file=$1',name))?.digest===digest)continue;
      await db.transaction(async tx=>{
        await circuits.importFile(JSON.parse(contents),tx);
        await tx.run('INSERT INTO bundled_circuits(file,digest) VALUES($1,$2) ON CONFLICT(file) DO UPDATE SET digest=excluded.digest',name,digest);
      });
    }catch(error){console.error('Circuit non importé ('+name+') : '+error.message);}
  }
}
