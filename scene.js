import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import { makeMicro } from './micro.js';
import {makeTarget} from './target.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const $=id=>document.getElementById(id);
const colors={
  heart:'#bc3636',lung_l:'#c47275',lung_r:'#c97879',branches_l:'#f7bf9a',branches_r:'#f7bf9a',liver:'#9d4132',kidney_l:'#b0493a',kidney_r:'#ad4336',
  spleen:'#8d3550',pancreas:'#dda954',colon:'#c57561',small_intestine:'#df9476',stomach:'#e88876',
  adrenal_l:'#e7b94f',adrenal_r:'#e7b94f',bronchi:'#f5bd93',trachea:'#edb896',esophagus:'#ecad7d',
  brain:'#dfae9e',brainstem:'#dfb491',cerebellum:'#c48777',gallbladder:'#5e934e',appendix:'#db8973',
  bladder:'#eab470',ureter_l:'#e2aa65',ureter_r:'#e2aa65',thyroid:'#d9866c',pharynx:'#c26758',thymus:'#c28470',
};
const hidden=new Set(['reproductive','prostate','pelvic_floor','eye_l','eye_r','pituitary','larynx','thymus','salivary_glands','tongue']);

const digest=new Set(['stomach','esophagus','pharynx','small_intestine','colon','gallbladder','liver','pancreas','appendix','spleen']);
const renal=new Set(['kidney_l','kidney_r','bladder','ureter_l','ureter_r','adrenal_l','adrenal_r']);
const vessels=new Set(['aorta','vena_cava_inferior','vena_cava_superior','arteries_abdomen','veins_abdomen','coronary_arteries']);
export const landmarks={
  brain:[0,1.65,.045], lung_r:[-.086,1.317,.064],lung_l:[.097,1.317,.058],heart:[.035,1.304,.07],
  liver:[-.060,1.171,.087],stomach:[.068,1.155,.081],small_intestine:[.012,1.005,.079],colon:[-.101,1.012,.069],
  kidney_l:[.067,1.118,-.014],kidney_r:[-.065,1.095,-.012],bladder:[0,.89,.018],blood:[-.005,1.342,.027],
  pancreas:[.012,1.112,.023],spleen:[.095,1.163,-.024],gallbladder:[-.04,1.123,.053],
  trachea:[0,1.414,.018],esophagus:[.006,1.35,-.018],
};
export const names={brain:"Brain",lung_r:"Right lung",lung_l:"Left lung",heart:"Heart",liver:"Liver",stomach:"Stomach",small_intestine:"Small intestine",colon:"Colon",kidney_l:"Left kidney",kidney_r:"Right kidney",bladder:"Bladder",blood:"Blood vessels",pancreas:"Pancreas",spleen:"Spleen",gallbladder:"Gallbladder",trachea:"Trachea",esophagus:"Oesophagus"};
const glVertex=`
varying vec3 vN; varying vec3 vP; varying vec3 vView;
uniform float pump;
uniform vec3 pivot;
void main(){
 vec4 wp=modelMatrix*vec4(position,1.);
 vP=wp.xyz;
 wp.xyz+=pump*(wp.xyz-pivot);
 vec4 eye=viewMatrix*wp;
 vView=eye.xyz;
 vN=normalize(normalMatrix*normal);
 gl_Position=projectionMatrix*eye;
}`;
const glFragment=`
varying vec3 vN; varying vec3 vP; varying vec3 vView;
uniform vec3 tint; uniform float alpha; uniform float hot; uniform float type;
uniform sampler2D grain;
float noise3(vec3 p){
 vec2 u=p.xy+vec2(53.,81.)*floor(p.z);
 return mix(texture2D(grain,(u+.5)/256.).x,texture2D(grain,(u+vec2(53.,81.)+.5)/256.).x,smoothstep(0.,1.,fract(p.z)));
}
void main(){
 vec3 n=normalize(vN);
 if(!gl_FrontFacing)n=-n;
 vec3 L=normalize(vec3(-.53,.72,.65)), R=normalize(vec3(.7,.31,-.7));
 float f=abs(n.z),rim=pow(1.-f,2.2);
 float key=dot(n,L),side=max(0.,dot(n,R));
 vec3 c;float a=alpha;
 if(type==1.){
    a*=max(smoothstep(.13,.225,abs(vP.y-.795)),smoothstep(.162,.215,abs(vP.x)));
    float face=smoothstep(1.42,1.58,vP.y);
    float sheen=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),36.);
    c=vec3(.16,.40,.52)*(.62+key*.45)+vec3(.3,.68,.86)*rim+sheen*.19;
    a*=clamp(.04+.7*rim+.11*side+face*(.20+.17*key),.02,.95);
 }else{
    float tex=0.;
    if(type==0.||type==4.){
      float fine=noise3(vP*620.)-.5;
      float lobes=noise3(vP*126.)-.5;
      float stain=noise3(vP*38.)-.5;
      tex=.16*stain+.105*lobes+.064*fine;
      if(type==4.)tex+=.047*sin(vP.y*850.+vP.x*180.+lobes*3.);
      n=normalize(n+vec3(fine,stain,lobes)*.066);
    }
    float diffuse=pow(max(0.,(key+.33)/1.33),1.13);
    vec3 base=tint*(1.+tex*2.1);
    c=base*(.34+1.06*diffuse+.17*max(n.y,0.));
    c+=vec3(.065,.16,.22)*side*side+base*.24*rim;
    float spec=max(dot(n,normalize(L+vec3(0.,0.,1.))),0.);
    c+=(.035*pow(spec,9.)+.114*pow(spec,55.))*(type==2.?.45:1.);
    c+=hot*(vec3(.14,.048,.004)+rim*vec3(1.,.55,.11));
 }
 gl_FragColor=vec4(c,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function material(mesh,system,grain){
  const k=mesh.name;
  let color=colors[k]||'#c98b6f',type=0;
  if(system==='skin'){type=1;color='#99cde9'}
  if(system==='skeleton'){type=2;color='#ebd9b7'}
  if(system==='muscles'){type=4;color='#b95a51'}
  if(system==='vessels'){type=3;color=/vein|cava/.test(k)?'#357fc6':'#d52e36'}
  if(system==='nerves'){type=3;color='#ffcf74'}
  const cent=new T.Box3().setFromObject(mesh,true).getCenter(V(0,0,0));
  const mat=new T.ShaderMaterial({vertexShader:glVertex,fragmentShader:glFragment,uniforms:{
    tint:{value:new T.Color(color)},type:{value:type},grain:{value:grain},pump:{value:0},
    pivot:{value:cent},hot:{value:0},alpha:{value:1}
  }});
  return mat;
}
function makeGrain(){
 const v=new Uint8Array(256*256);let seed=83;
 for(let i=0;i<v.length;i++){seed=(1664525*seed+1013904223)>>>0;v[i]=seed>>>24}
 const tex=new T.DataTexture(v,256,256,T.RedFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex;
}
function smoothLow(mesh){
 // Smooth shared vertex normals on faceted low-resolution meshes in the source atlas.
 const geom=mesh.geometry;
 if(!geom.index||geom.index.count>18000)return;
 const pos=geom.attributes.position;
 const v=Array.from({length:pos.count},(_,i)=>V(0,0,0).fromBufferAttribute(pos,i));
 const ids=geom.index.array, normals=v.map(()=>V(0,0,0)), links=v.map(()=>new Set());
 const ab=V(),ac=V();
 for(let i=0;i<ids.length;i+=3){
   const a=ids[i],b=ids[i+1],c=ids[i+2];
   ab.subVectors(v[b],v[a]);ac.subVectors(v[c],v[a]);ab.cross(ac).normalize();
   for(const j of [a,b,c]){normals[j].add(ab);for(const p of [a,b,c])if(j!==p)links[j].add(p);}
 }
 for(const n of normals)n.normalize();
 const flat=[];
 for(let i=0;i<v.length;i++){
   const n=normals[i].clone().multiplyScalar(links[i].size*1.65);
   for(const j of links[i])if(normals[i].dot(normals[j])>0)n.add(normals[j]);
   n.normalize();flat.push(n.x,n.y,n.z);
 }
 geom.setAttribute('normal',new T.Float32BufferAttribute(flat,3));
}


// Subdivide the coarser organ surfaces without changing their position in the atlas.
function refine(m,times){
 const g=m.geometry;
 const remap=[],weld=new Map();let v=[];
 for(let i=0;i<g.attributes.position.count;i++){
    const p=V().fromBufferAttribute(g.attributes.position,i);
    const key=p.toArray().map(c=>Math.round(c*30000)).join(',');
    if(!weld.has(key)){weld.set(key,v.length);v.push(p)}
    remap.push(weld.get(key));
 }
 let f=Array.from(g.index.array,n=>remap[n]);
 for(let t=0;t<times;t++){
   const neighbors=v.map(()=>new Set()),edges=new Map(),next=[],verts=v.map(x=>x.clone());
   function split(a,b,c){
     const key=Math.min(a,b)*v.length+Math.max(a,b);
     neighbors[a].add(b);neighbors[b].add(a);
     if(edges.has(key)){
       const e=edges.get(key);
       verts[e.id].multiplyScalar(.75).addScaledVector(v[e.c],.125).addScaledVector(v[c],.125);
       return e.id;
     }
     const id=verts.length;
     verts.push(v[a].clone().lerp(v[b],.5));edges.set(key,{id,c});return id;
   }
   for(let i=0;i<f.length;i+=3){
     const a=f[i],b=f[i+1],c=f[i+2],u=split(a,b,c),w=split(b,c,a),s=split(c,a,b);
     next.push(a,u,s,u,b,w,s,w,c,u,w,s);
   }
   neighbors.forEach((adj,i)=>{
     const n=adj.size;if(!n)return;
     const b=(n===3?3/16:3/(8*n))*.78;
     verts[i].multiplyScalar(1-b*n);for(const j of adj)verts[i].addScaledVector(v[j],b);
   });
   v=verts;f=next;
 }
 const geo=new T.BufferGeometry().setFromPoints(v);geo.setIndex(f);geo.computeVertexNormals();
 m.geometry=geo;
}
const gut=[.015,1.019,.073], gate=[-.014,1.153,.026], hepatic=[-.052,1.191,.051];
const swallow=[[0,1.527,.081],[0,1.51,.004],[0,1.47,-.012],[.005,1.358,-.017],[.009,1.244,.002],[.04,1.204,.048],[.082,1.167,.057],[.049,1.132,.066],[.006,1.137,.035],[.012,1.086,.063],[-.032,1.061,.061],gut];
const portal=[gut,[.049,1.05,.07],[.014,1.082,.048],[-.01,1.102,.026],gate,hepatic];
const flow=[hepatic,[-.025,1.22,.033],[-.014,1.254,.022],[-.016,1.30,.03],[.012,1.34,.038],[.071,1.35,.008],[.088,1.308,-.005],[.031,1.308,.018],[.046,1.281,.05],[.01,1.345,.054],[.011,1.38,.027],[.023,1.37,-.008],[.021,1.27,-.028]];
const arterial=[[.021,1.27,-.028],[.016,1.21,-.024],[.01,1.158,-.019]];
const paths=[[swallow],[portal],[flow],[-1,1].map(s=>[...arterial,[s*.037,1.136,-.018],[s*.062,s>0?1.114:1.09,-.022],[s*.055,1.059,-.021],[s*.046,.99,-.017],[s*.031,.926,.006],[s*.016,.893,.015]])];
const bile=[hepatic,[-.034,1.15,.038],[-.036,1.116,.06],[-.018,1.094,.042],[.015,1.057,.07],[.056,1.03,.071]];
const hepaticFocus=[gate,hepatic,[-.081,1.202,.038],[-.069,1.226,.02],[-.03,1.202,.021],[-.016,1.241,.018]];
const zero={x:0,y:1.27,z:0,span:1.02,yaw:0,pitch:0};
const full={...zero,y:.866,span:1.91};
const frames=[
 {...zero,span:.79,y:1.281,yaw:.35},
 {...zero,y:1.13,span:.41,yaw:-.29,pitch:.12},
 {...zero,y:1.285,span:.43,yaw:.32},
 {...zero,y:1.063,span:.56,yaw:-.20}
];
const focusKeys=[
 ['esophagus','stomach','small_intestine'],['small_intestine','liver'],['heart','blood'],['kidney_l','kidney_r','bladder']
];
const byLayer={
 anatomy:['brain','lung_r','heart','liver','stomach','small_intestine','bladder'],
 respiratory:['lung_l','lung_r','trachea'],vessels:['heart','blood'],bones:[],muscles:[],digestive:['esophagus','stomach','liver','small_intestine','colon'],urinary:['kidney_l','kidney_r','bladder'],
 nervous:['brain']
};
function trackingScene(scene){
 const group=new T.Group();scene.add(group);let tracks=[],medicine,stage;
 const geo=new T.SphereGeometry(1,14,10);
 const glow=new T.MeshBasicMaterial({color:0xffd964,depthTest:false,depthWrite:false,transparent:true});
 const ball=new T.MeshBasicMaterial({color:0xfff9d0,depthTest:false,depthWrite:false,transparent:true});
 const lineMat=new T.MeshBasicMaterial({color:0xffb42c,depthTest:false,depthWrite:false,transparent:true,opacity:.56});
 const halo=new T.MeshBasicMaterial({color:0xffab10,depthTest:false,depthWrite:false,transparent:true,opacity:.18,blending:T.AdditiveBlending});
 const capsule=new T.Group();
 for(let i=0;i<2;i++){
   const med=new T.Mesh(new T.CapsuleGeometry(.006,.006,5,12),i?ball:glow);
   med.position.y=(i-.5)*.009;med.renderOrder=27+i;capsule.add(med);
 }
 const tablet=new T.Mesh(new T.CylinderGeometry(.009,.009,.007,20),ball);tablet.renderOrder=28;
 group.add(capsule,tablet);
 function start(s,d){
   medicine=d;stage=s;
   for(const path of tracks){
     path.line.geometry.dispose();group.remove(path.line);
     for(const p of path.cells)group.remove(...p);
   }
   tracks=[];group.visible=s>=0;
   if(s<0)return;
   const curves=s===2&&d==='warfarin'?[hepaticFocus]:s===3&&d==='apixaban'?[...paths[3],bile]:paths[s];
   for(const coords of curves){
     const curve=new T.CatmullRomCurve3(coords.map(c=>V(...c)));
     const line=new T.Mesh(new T.TubeGeometry(curve,118,.0013,6,false),lineMat);
     line.renderOrder=21;group.add(line);
     const cells=Array.from({length:11},()=>[halo,glow,ball].map((m,i)=>{
       const point=new T.Mesh(geo,m);point.renderOrder=22+i;group.add(point);return point;
     }));
     tracks.push({curve,line,cells});
   }
 }
 function tick(f,state){
   if(stage<0)return;
   // Scale the route by normalized mass or transfer rate. Chapter timing,
   // path geometry and pulse counts are illustrative, never molecular counts.
   const signal=clamp(state?.weight??1,0,1);
   const strength=Math.sqrt(signal);
   lineMat.opacity=.13+.53*strength;
   ball.opacity=.44+.56*strength;
   glow.opacity=.24+.76*strength;
   halo.opacity=.04+.21*strength;
   capsule.visible=stage===0&&medicine==='dabigatran'&&f<.7;
   tablet.visible=stage===0&&medicine!=='dabigatran'&&f<.7;
   if(stage===0){
     const shape=capsule.visible?capsule:tablet;
     shape.position.copy(tracks[0].curve.getPointAt(Math.min(.79,f*1.14)));
     shape.rotation.set(.56,0,f*10);shape.scale.setScalar(clamp((.7-f)*18,0,1));
   }
   for(const {cells,curve} of tracks){
     cells.forEach((parts,i)=>{
       const t=stage===0?f*1.14-i*.025:((f*2.15+(11-i)/11)%1);
       const size=(.44+.71*strength)*(stage===0?.0043:.0033)*(.8+.2*Math.cos(i))*(t<0||t>1?0:Math.min(t*14,(1-t)*12,1));
       if(size<=0){for(const p of parts)p.visible=false;return}
       const pos=curve.getPointAt(t);
       parts.forEach((p,j)=>{p.visible=true;p.position.copy(pos);p.scale.setScalar(size*[2.3,1,.58][j])});
     });
   }
 }
 return {start,tick};
}
const readData=id=>JSON.parse($(id).textContent);
export async function makeViewer(ui){
 const canvas=$('body3d'),box=$('stage');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,6);
 const src=$('atlas').textContent;
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(src):Uint8Array.from(atob(src),s=>s.charCodeAt(0));
 const {scene:body}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer,'');
 scene.add(body);body.updateMatrixWorld(true);
 // The BodyParts3D lung group mainly contains airways. Fit separate HRA
 // segment surfaces to the thoracic region for a layered teaching view.
 body.getObjectByName('lung_r').name='branches_r';
 body.getObjectByName('lung_l').name='branches_l';
 const pulmonary=new T.Group();pulmonary.name='organs';scene.add(pulmonary);
 for(const {side,points,index} of readData('lungs')){
   const xyz=[];
   for(let i=0;i<points.length;i+=3){
     const x=points[i]/10000,y=points[i+1]/10000,z=points[i+2]/10000;
     const lift=clamp((.525-y)*8,0,1);
     const indentation=Math.exp(-Math.pow((y-.485)*13,2))*clamp((z+.032)*9,0,1);
     const offset=side==='l'?1:-1;
     xyz.push(x*.86+offset*(.009+indentation*(side==='l'?.034:.018)),y*.99+.832+lift*(side==='l'?.002:.017),z*.91-.006);
   }
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geom.setIndex(index);geom.computeVertexNormals();
   const segment=new T.Mesh(geom);segment.name='lung_'+side;pulmonary.add(segment);
 }
 pulmonary.updateMatrixWorld(true);
 const meshes=[],grain=makeGrain(),track=trackingScene(scene);
 for(const atlas of [body,pulmonary])atlas.traverse(m=>{
   if(!m.isMesh)return;
   if(hidden.has(m.name)){m.visible=false;return}
   const system=m.parent.name;
   if(system==='organs'){
     if(m.name.startsWith('branches_')){
       // Exclude small disconnected fragments well below the pulmonary tree.
       const g=m.geometry,idx=g.index.array,attr=g.attributes.position,faces=[],verts=[],p=V();
       for(let i=0;i<attr.count;i++){
         p.fromBufferAttribute(attr,i).applyMatrix4(m.matrixWorld);
         const offset=m.name.endsWith('_l')?1:-1;
         const x=p.x*.92+offset*.004,y=(p.y-1.326)*.84+1.338;
         verts.push(x,y,p.z*.83);
       }
       for(let i=0;i<idx.length;i+=3){
          if(verts[3*idx[i]+1]>1.2)faces.push(idx[i],idx[i+1],idx[i+2]);
       }
       const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(faces);geo.computeVertexNormals();
       m.geometry=geo;m.position.set(0,0,0);m.scale.setScalar(1);m.quaternion.identity();m.updateMatrixWorld(true);
     }
     else if(/^(stomach|kidney_|spleen|bladder|gallbladder|adrenal_)/.test(m.name))refine(m,2);
     else if(/^(colon|small_intestine)/.test(m.name))refine(m,2);
     else if(!m.name.startsWith('lung_'))smoothLow(m);
   }
   m.material=material(m,system,grain);
   if(m.name.startsWith('lung_')){m.material.uniforms.pivot.value.set(m.name.endsWith('l')?.071:-.071,1.337,-.008);m.material.side=T.DoubleSide}
   if(m.name==='heart'||m.name==='coronary_arteries')m.material.uniforms.pivot.value.set(.022,1.30,.023);
   meshes.push({m,k:m.name,system,u:m.material.uniforms});
 });
 // Additional close-ups use native atlas bounds, with the label anchored
 // to the closest sampled vertex instead of the centre of an empty cavity.
 const extra=new Map(),p=V(0,0,0),ray=new T.Raycaster();
 const friendly={vena_cava_superior:'Superior vena cava',vena_cava_inferior:'Inferior vena cava',spine_lumbar:'Lumbar spine',spine_thoracic:'Thoracic spine',spine_cervical:'Cervical spine',iliopsoas:'Iliopsoas',adrenal:'Adrenal gland',carotid:'Carotid artery',hand:'Hand bones',foot:'Foot bones',forearm:'Forearm bones',lower_leg:'Lower leg bones',veins_thorax:'Thoracic veins',arteries_thorax:'Thoracic arteries',arteries_abdomen:'Abdominal arteries',veins_abdomen:'Abdominal veins',arteries_head:'Arteries of the head',arteries_arm:'Arm arteries',arteries_leg:'Leg arteries',veins_arm:'Arm veins',veins_leg:'Leg veins',arteries_pelvis:'Pelvic arteries',veins_pelvis:'Pelvic veins',shin:'Shin muscles',calf:'Calf muscles'};
 for(const {m,k,system} of meshes){
   if(names[k]||system==='skin'||k.startsWith('branches_'))continue;
   const box=new T.Box3().setFromObject(m,true),c=box.getCenter(V()),s=box.getSize(V());
   const side=k.endsWith('_l')?'Left ':k.endsWith('_r')?'Right ':'';
   const base=k.replace(/_[lr]$/,'');
   const word=side+(friendly[base]||base.split('_').join(' ')).toLowerCase();
   names[k]=word.charAt(0).toUpperCase()+word.slice(1);
   let best=Infinity;
   const attr=m.geometry.attributes.position;
   for(let i=0;i<attr.count;i+=Math.max(1,Math.floor(attr.count/520))){
     p.fromBufferAttribute(attr,i).applyMatrix4(m.matrixWorld);
     const d=p.distanceToSquared(c)-.03*p.z;
     if(d<best){best=d;landmarks[k]=p.toArray()}
   }
   extra.set(k,{center:c,span:clamp(Math.max(s.y*1.5,s.x*1.54,s.z*1.62),.12,1.45),system});
 }
 const systems={organs:'Other organs',skeleton:'Bones',muscles:'Muscles',vessels:'Blood vessels',nerves:'Nervous system'};
 for(const [sys,title] of Object.entries(systems)){
   const group=document.createElement('optgroup');group.label=title;
   for(const [k,e] of [...extra].sort(([a],[b])=>names[a].localeCompare(names[b]))){
     if(sys===e.system)group.append(new Option(names[k],k));
   }
   $('organ').append(group);
 }
 function pick(e){
   const r=canvas.getBoundingClientRect();
   ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera);
   const targets=meshes.filter(({m,system,k,u})=>m.visible&&system!=='skin'&&u.alpha.value>=.56&&(names[k]||k.startsWith('branches_'))).map(a=>a.m);
   const hit=ray.intersectObjects(targets,false)[0];
   if(hit)ui.onOrgan(hit.object.name.replace('branches_','lung_'));
 }
 let clickStart=null;
 const view={...zero},goal={...zero};
 let w=0,h=0,layer='anatomy',organ='',step=-1,drug='',tags=[],active=[],fullSize=false,fraction=0;
 let micro,targetView,smallRender;
 const labelKeys=[];
 for(const key of Object.keys(names)){
   const btn=document.createElement('button');
   btn.className='marker';btn.type='button';btn.textContent=names[key];btn.hidden=true;
   btn.addEventListener('click',()=>ui.onOrgan(key));$('tags').appendChild(btn);
   const path=document.createElementNS('http://www.w3.org/2000/svg','path');
   const node=document.createElementNS(path.namespaceURI,'circle');node.setAttribute('r',3.3);
   $('leaders').append(path,node);labelKeys.push({key,btn,path,node});
 }
 function updateLabels(){
   const rows=[[],[]];
   for(const el of labelKeys){
     const {key,btn,path,node}=el;
     const point=V(...landmarks[key]).project(camera);
     const x=(point.x+1)*w/2,y=(1-point.y)*h/2;
     const show=tags.includes(key)&&ui.labels&&y>16&&y<h-14&&x>6&&x<w-6;
     btn.hidden=!show;path.style.display=node.style.display=show?'':'none';
     if(!show)continue;
     const side=organ&&w<500?+(x<w/2):x<w/2-.001?0:x>w/2+.001?1:+(key==='brain');
     rows[side].push({...el,x,y});
   }
   for(let side=0;side<2;side++){
     const arr=rows[side].sort((a,b)=>a.y-b.y);
     let lower=20;
     arr.forEach(({key,btn,path,node,x,y},i)=>{
       const dy=clamp(y+(organ&&w<500?-68:i%2?13:-14),lower,h-22-(arr.length-1-i)*34);lower=dy+34;
       const dx=side?w-13:13;
       btn.style.transform='translate('+dx+'px,'+dy+'px) translate('+(side?'-100%':'0')+',-50%)';
       const cue=ui.cues?.alerts?.[key==='kidney_r'?'kidney_l':key];
       const flagged=!!cue||key==='stomach'&&ui.cues?.stomach||key==='liver'&&ui.cues?.vitamin||key.startsWith('kidney')&&ui.cues?.renal;
       btn.classList.toggle('caution',!!flagged);
       btn.classList.toggle('criticalCue',cue?.level==='urgent'||cue?.level==='hold');
       btn.title=cue?cue.title:flagged?'Review this structure in the current case':'Inspect '+names[key];
       const len=btn.offsetWidth,end=side?dx-len:dx+len;
       const mid=end+(x-end)*.46;
       path.setAttribute('d','M'+x+' '+y+' L'+mid+' '+dy+' H'+end);
       node.setAttribute('cx',x);node.setAttribute('cy',y);
       const hot=active.includes(key)||flagged;
       btn.classList.toggle('hot',hot);node.setAttribute('class',hot?'hot':'');path.setAttribute('class',hot?'hot':'');
     });
   }
 }
 function appearance(){
   for(const {m,k,system:g,u} of meshes){
     let a=0;
     const bone=g==='skeleton',skin=g==='skin',v=g==='vessels',muscle=g==='muscles',vis=g==='organs';
     const hot=active.includes(k)||active.includes('blood')&&vessels.has(k);
     if(skin)a=organ?.24:layer==='anatomy'&&step<0?.94:.61;
     else if(organ){
       if(hot)a=1;
       else if(extra.has(organ))a=bone?.067:v&&vessels.has(k)?.09:vis?.038:0;
       else if(k.startsWith('branches_'))a=0;
       else if(organ==='heart'&&['aorta','vena_cava_superior','vena_cava_inferior'].includes(k))a=.69;
       else if(organ==='heart'&&k==='coronary_arteries'||organ==='brain'&&/brainstem|cerebellum/.test(k))a=1;
       else if(organ==='blood'&&v)a=.92;
       else if(organ.startsWith('kidney')&&renal.has(k))a=.58;
       else if(v&&vessels.has(k))a=.26;
       else if(vis)a=.048;
       else if(bone)a=.043;
     }else if(step>=0){
       if(hot)a=1;
       else if(vis){
         a=step===0&&digest.has(k)?.71:step===1&&digest.has(k)?.47:step===2&&drug!=='warfarin'&&k.startsWith('lung')?.46:step===3&&renal.has(k)?.96:.12;
         if(step===0&&k==='liver'||step===1&&k==='colon'||step===3&&k==='colon')a=.21;
       }else if(v)a=(vessels.has(k)||k==='arteries_thorax')?(step>=2?.72:.39):.085;
       else if(bone)a=.075;
     }else if(layer==='anatomy'){
       if(vis)a=k.startsWith('branches_')?0:1;
       if(bone)a=/ribs|sternum/.test(k)?.085:/teeth|mandible|skull/.test(k)?.17:/pelvis|clavicle/.test(k)?.29:.62;
       if(muscle&&/deltoid|upper_arm|forearm|quadriceps|calf|shin/.test(k))a=.16;
       if(v)a=/coronary|aorta|cava|carotid/.test(k)?1:/arm|leg/.test(k)?.83:/abdomen|pelvis|head/.test(k)?.22:.43;
     }else if(layer==='respiratory')a=k.startsWith('lung_')?.13:/^(branches_|trachea|bronchi|pharynx)/.test(k)?1:bone?.055:0;
     else if(layer==='bones')a=bone?1:0;
     else if(layer==='vessels')a=v||k==='heart'?1:bone?.08:0;
     else if(layer==='muscles')a=muscle?1:bone?.6:0;
     else if(layer==='nervous')a=g==='nerves'||/brain|cerebellum/.test(k)?1:bone?.13:0;
     else if(layer==='digestive')a=digest.has(k)?1:bone?.068:0;
     else if(layer==='urinary')a=renal.has(k)?1:vessels.has(k)?.37:bone?.1:0;
     if(k.startsWith('branches_')&&layer!=='respiratory')a=0;
     m.visible=a>0;
     if(!m.visible)continue;
     const mat=m.material;u.alpha.value=a;u.hot.value=hot&&step>=0?.42:step<0&&ui.cues?.alerts?.[k==='kidney_r'?'kidney_l':k]?.level&&(!organ||hot)?.32:0;
     const trans=a<1||skin;
     if(mat.transparent!==trans){mat.transparent=trans;mat.needsUpdate=true;}
     mat.depthWrite=!trans;m.renderOrder=skin?8:v?3:bone?4:muscle?5:1;
   }
 }
 function set(next){
   ({layer,organ,step,drug,fullSize}=next);
   const war=step===2&&drug==='warfarin';
   active=organ?[organ]:war?['liver']:step>=0?focusKeys[step]:[];
   tags=organ?[organ]:step>=0?active:byLayer[layer];
   if(!organ&&step<0&&layer==='anatomy'&&ui.cues?.alerts){
     const affected=Object.keys(ui.cues.alerts);
     tags=[...new Set([...affected,...tags])].slice(0,8);
   }
   if(!organ&&step===3&&drug==='apixaban')tags=[...tags,'liver','small_intestine'];
   const center=organ?landmarks[organ]:null;
   const dest=organ?{...zero,x:center[0]*.64,y:center[1],z:center[2]*.42,span:/intestine|colon|lung|esophagus|blood/.test(organ)?.48:/kidney|spleen|bladder|heart/.test(organ)?.235:organ==='gallbladder'?.163:.355,yaw:center[0]*2.2}:layer==='respiratory'&&!fullSize?{...zero,y:1.331,span:.465}:war?{...frames[1],y:1.18,span:.35}:step>=0?frames[step]:fullSize?full:zero;
   if(extra.has(organ)){
     const {center,span}=extra.get(organ);
     Object.assign(dest,{x:center.x,y:center.y,z:center.z,span,yaw:.16});
   }
   Object.assign(goal,dest);goal.yaw+=Math.round((view.yaw-goal.yaw)/(Math.PI*2))*Math.PI*2;
   track.start(step,drug);appearance();dirty=true;
 }
 function zoom(f){goal.span=clamp(goal.span*f,.115,2.45);dirty=true}
 const pts=new Map();let dist;
 const separate=()=>{const [a,b]=[...pts.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
 canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);
    clickStart=pts.size===1?[e.clientX,e.clientY]:null;
    if(pts.size===2)dist=separate();
 };
 canvas.onpointermove=e=>{
   const p=pts.get(e.pointerId);if(!p)return;
   if(clickStart&&Math.hypot(e.clientX-clickStart[0],e.clientY-clickStart[1])>5)clickStart=null;
   const dx=e.clientX-p[0],dy=e.clientY-p[1];pts.set(e.pointerId,[e.clientX,e.clientY]);
   if(pts.size===2){const d=separate();if(d&&dist)zoom(dist/d);dist=d;}
   else if(e.shiftKey||e.buttons===2){goal.y=clamp(goal.y+dy*goal.span/h,-.02,1.78);goal.x=clamp(goal.x-dx*goal.span/h,-.38,.38)}
   else{goal.yaw-=dx*.009;goal.pitch=clamp(goal.pitch+dy*.008,-1.2,1.2)}
   dirty=true;
 };
 canvas.onpointerup=e=>{
    if(clickStart&&e.button===0)pick(e);clickStart=null;pts.delete(e.pointerId);
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{clickStart=null;pts.delete(e.pointerId)};
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onwheel=e=>{if(e.ctrlKey)return;e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.0012,-.32,.32)))};
 canvas.onkeydown=e=>{
   if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','-','='].includes(e.key))return;
   e.preventDefault();
   if(e.key==='ArrowLeft')goal.yaw-=.18;else if(e.key==='ArrowRight')goal.yaw+=.18;
   else if(e.key==='ArrowUp'||e.key==='ArrowDown')goal.pitch=clamp(goal.pitch+(e.key==='ArrowUp'?.14:-.14),-1.2,1.2);
   else zoom(e.key==='-'?1.15:.86);
   dirty=true;
 };
 let last=0,dirty=true,clock=0;
 function resize(){
   w=box.clientWidth;h=box.clientHeight;
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
   renderer.setSize(w,h,false);dirty=true;
 }
 new ResizeObserver(resize).observe(box);resize();
 function draw(ts,t,motion){
   const dt=Math.min(.12,(ts-last)*.001);
   if(!dirty&&!motion&&fraction===t)return;
   if(ts-last< (motion||pts.size?30:17)||!w||!h)return;
   last=ts;fraction=t;if(motion)clock+=dt;
   let diff=0;
   for(const k in goal){
     const err=goal[k]-view[k];diff+=Math.abs(err);
     view[k]+=err*(1-Math.exp(-dt*(pts.size?30:10)));
   }
   dirty=diff>.00015;
   const asp=w/h;
   const size=view.span*Math.max(1,(view.span>1.5?.405:.68)/asp);
   camera.left=-size*asp/2;camera.right=-camera.left;camera.top=size/2;camera.bottom=-size/2;
   const dir=new T.Spherical(2.4,Math.PI/2-view.pitch,view.yaw);
   const target=V(view.x,view.y,view.z);
   camera.position.setFromSpherical(dir).add(target);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
   const beat=(clock*1.15)%1;
   const pump=-.055*Math.exp(-(((beat-.22)*10)**2))-.018*Math.exp(-(((beat-.44)*13)**2));
   for(const {k,u,m} of meshes){
     if(!m.visible)continue;
     if(step>=0&&ui.pk){
       const amount=ui.pk;
       const selected=active.includes(k)||active.includes('blood')&&vessels.has(k);
       u.hot.value=selected?.11+.55*Math.sqrt(amount.weight):0;
       if(k==='small_intestine'&&step===0)u.hot.value=.09+.35*(1-amount.gut);
       if(k==='liver'&&step===2&&drug==='warfarin')u.hot.value=.18+.43*amount.level;
       if(k==='bladder'&&step===3)u.hot.value=.15+.35*amount.removed;
       if(k==='aorta'||k==='vena_cava_inferior')u.hot.value=.4*amount.level;
     }
     if(k==='heart'||k==='coronary_arteries')u.pump.value=pump;
     if(k.startsWith('lung')||k.startsWith('branches_'))u.pump.value=.014*Math.sin(clock*1.55);
   }
   track.tick(t,ui.pk);renderer.render(scene,camera);updateLabels();
   if(step===2){
     if(!micro){
       micro=makeMicro(T);targetView=makeTarget(T);smallRender=new T.WebGLRenderer({canvas:$('micro'),antialias:true,preserveDrawingBuffer:true});
       smallRender.setPixelRatio(Math.min(devicePixelRatio,1.5));
     }
     const W=$('micro').clientWidth,H=$('micro').clientHeight;
     if(W&&H){
       if($('micro').width!==Math.floor(W*smallRender.getPixelRatio()))smallRender.setSize(W,H,false);
       const showBinding=ui.detail==='target'||ui.detail==='auto'&&t>=.36;
       const detail=showBinding?targetView:micro;
       if(showBinding)targetView.update(ui.detail==='auto'?(t-.36)/.64:t,W/H,drug);
       else micro.update(5+t*7,W/H);
       const targetName={apixaban:'Factor Xa',dabigatran:'Thrombin',warfarin:'Liver VKORC1'}[drug];
       const caption=showBinding?targetName+' inhibition · Schematic':'Blood cells & fibrin · Illustration';
       if($('microTitle').textContent!==caption)$('microTitle').textContent=caption;
       $('microbox').dataset.visible=showBinding?'target':'flow';
       $('microbox').title=showBinding?'Show blood flow':'Show the drug target';
       smallRender.render(detail.scene,detail.camera);
     }
   }
 }
 return {set,zoom,draw,invalidate:()=>{dirty=true},reset:()=>{Object.assign(view,goal);dirty=true}};
}
