// Public, de-identified trial release only. No patient records enter the HTML.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
fs.mkdirSync('data',{recursive:true});
const checks=['a350aed2329bbcde23c05caaa96b9275b44b017adecc2fd02231d590454695d5','bab564a5e44328d4c8c1cce534d029366d2847c79548d8a5de5f00f2d1bbcf8c'];
const files=[
 ['IST_corrected.csv','eca52b56-6d1b-47b3-814a-0b7089f8c870','data'],
 ['IST_variables.csv','069dc665-f3c8-4c95-8ec0-bf6736e0c8ac','docs']
];
for(const [name,id,mirror] of files){
 const output='data/'+name;
 const expected=checks[mirror==='data'?0:1];
 if(fs.existsSync(output)&&createHash('sha256').update(fs.readFileSync(output)).digest('hex')===expected){console.log('Verified existing '+name);continue}
 for(const addr of ['https://datashare.ed.ac.uk/server/api/core/bitstreams/'+id+'/content','https://raw.githubusercontent.com/ebergel/ist-1-database/main/'+mirror+'/'+name]){
  try{
   const response=await fetch(addr,{signal:AbortSignal.timeout(80000)});
   if(!response.ok)throw Error(response.statusText);
   const buf=Buffer.from(await response.arrayBuffer());
   if(buf.length<(mirror==='data'?4500000:5500)||!buf.subarray(0,2000).toString().toUpperCase().includes('RCONSC'))throw Error('Unexpected format');
   if(createHash('sha256').update(buf).digest('hex')!==expected)throw Error('Hash mismatch');
   fs.writeFileSync(output,buf);
   console.log(addr,name,buf.length,createHash('sha256').update(buf).digest('hex'));
   break;
  }catch(e){console.log(addr,e.message,e.cause?.message||'')}
 }
 if(!fs.existsSync(output)||createHash('sha256').update(fs.readFileSync(output)).digest('hex')!==expected)throw Error('Unable to retrieve '+name);
}
