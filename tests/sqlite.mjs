import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
export function database() {
  const db=new DatabaseSync(':memory:');
  const migrations=new URL('../migrations/',import.meta.url);
  for(const name of readdirSync(migrations).filter(n=>n.endsWith('.sql')).sort()) db.exec(readFileSync(new URL(name,migrations),'utf8'));
  const prepare=(text)=>({bind(...values){return statement(text,values);},...statement(text,[])});
  const statement=(text,values)=>({
    async first(){const result=db.prepare(text).get(...values);return result?{...result}:null;},
    async all(){return{results:db.prepare(text).all(...values).map(r=>({...r})),success:true};},
    async run(){const result=db.prepare(text).run(...values);return{success:true,meta:{changes:Number(result.changes)}};},
    _text:text,_values:values
  });
  return {prepare,async batch(statements){db.exec('BEGIN IMMEDIATE');try{const out=[];for(const s of statements){if(db.prepare(s._text).columns().length)out.push({results:db.prepare(s._text).all(...s._values).map(r=>({...r}))});else out.push(await s.run());}db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}},raw:db,close:()=>db.close()};
}
