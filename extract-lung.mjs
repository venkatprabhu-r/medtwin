import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';import fs from 'node:fs';
const buf=fs.readFileSync('lung-hra.glb');
const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');
g.scene.updateMatrixWorld(true);
// Keep only the pulmonary segments of the five lobes. Quantize to 0.1 mm.
// The source is HRA's 3D Reference Organ for Lung, Male v1.4.
// https://cdn.humanatlas.io/digital-objects/ref-organ/lung-male/v1.4/assets/3d-vh-m-lung.glb
const segments=[];
g.scene.traverse(m=>{
 if(!m.isMesh||!m.name.includes('bronchopulmonary_segment'))return;
 const side=m.name.includes('_left_')?'l':'r';
 const attribute=m.geometry.attributes.position;
 const points=[];
 for(let i=0;i<attribute.count;i++){
   const v=new T.Vector3().fromBufferAttribute(attribute,i).applyMatrix4(m.matrixWorld);
   points.push(...v.toArray().map(x=>Math.round(x*10000)));
 }
 segments.push({side,points,index:Array.from(m.geometry.index.array)});
});
if(segments.length<15)throw Error('Failed to extract lung lobes');
fs.writeFileSync('lung-segments.json',JSON.stringify(segments));
console.log('Extracted '+segments.length+' pulmonary segments.');
