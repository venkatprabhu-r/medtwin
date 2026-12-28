// Exact four-input Shapley decomposition of a synthetic exposure forecast.
// Never pass recorded medication doses or human assays to this model.
import {profiles,kidneys,pastEpisode,simulate} from './pk.js';
import {forecast} from './exposure-net.js';
export function explainExposure(c,id,kind,horizon=24){
 if(!['slow','usual','fast'].includes(kind)||![24,48].includes(horizon)||!Object.hasOwn(profiles,id))return null;
 if(simulate(id,c).stop)return null;
 const profile=profiles[id],at=kidneys.indexOf(c.crcl);
 if(at===-1)return null;
 const reference=pastEpisode(id,'usual'),obs=pastEpisode(id,kind);
 const values=[];
 for(let mask=0;mask<16;mask++){
   const input=reference.map((v,j)=>mask&(2<<j)?obs[j]:v);
   const z=forecast(profile.ka,profile.ref,mask&1?profile.half[at]:profile.ref,input);
   if(!z)return null;
   values.push(z[horizon===24?0:1]);
 }
 const terms=['Renal preset','Earlier 4 h fraction','Earlier 12 h fraction','Earlier 24 h fraction'].map((name,j)=>{
   const bit=1<<j;
   let delta=0;
   for(let m=0;m<16;m++){
     if(m&bit)continue;
     const size=m.toString(2).split('1').length-1;
     delta+=[1/4,1/12,1/12,1/4][size]*(values[m|bit]-values[m]);
   }
   return {name,delta};
 });
 return {id,horizon,kind,prior:obs,reference,baseline:values[0],prediction:values[15],terms};
}
