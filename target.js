// A stylised encounter between a drug (gold) and a protein (blue/green).
// No atom coordinates, docking, affinity calculation or target occupancy.
export function makeTarget(T){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,2.2,.1,40);
 camera.position.z=5;
 scene.background=new T.Color('#071a2a');
 const stage=new T.Group(),ligand=new T.Group();
 scene.add(stage);stage.add(ligand);
 const key=new T.DirectionalLight(0xedffff,2.7),edge=new T.DirectionalLight(0x4edbff,3.1);
 key.position.set(2.2,3.2,4);edge.position.set(-3,1,-2);
 scene.add(key,edge,new T.HemisphereLight(0xadeefa,0xaa8c9e,1.2));
 const beacon=new T.PointLight(0xffbb51,2.1,3);
 ligand.add(beacon);beacon.position.set(.19,.52,.46);
 const proteinMat=new T.MeshPhongMaterial({color:0x429fa6,specular:0x6598ae,shininess:30});
 const sphere=new T.SphereGeometry(1,18,12);
 const shape=new T.InstancedMesh(sphere,proteinMat,145),dummy=new T.Object3D();
 shape.frustumCulled=false;
 const color=new T.Color();
 for(let i=0;i<145;i++){
   const v=(i+.5)/145,a=i*2.39996;
   const x=2*v-1,r=Math.sqrt(1-x*x);
   const y=Math.sin(a)*r,z=Math.cos(a)*r;
   const pocket=Math.pow(Math.max(x,0),8);
   dummy.position.set(.94*x+.49*pocket,y*1.01,z*.88);
   // Fold both lobes inwards, leaving a shallow central cleft facing right.
   dummy.position.x-=1.03*pocket;
   const s=.26+.115*Math.sin(i*42.6)**2;
   dummy.scale.set(s,s*.96,s*1.14);
   dummy.updateMatrix();shape.setMatrixAt(i,dummy.matrix);
   shape.setColorAt(i,color.setHSL(.485+.046*Math.sin(i*3),.59,.45+.095*Math.sin(i*1.5)));
 }
 stage.add(shape);stage.position.x=-.63;
 const light=new T.MeshPhongMaterial({color:0xffbd34,emissive:0x6d3806,specular:0xffefbc,shininess:45});
 for(let i=0;i<8;i++){
   const blob=new T.Mesh(sphere,light);
   blob.scale.setScalar(.14+.05*(i%2));
   blob.position.set(.12*i-.32,.105*Math.sin(i*1.1),.1*Math.cos(i*.9));ligand.add(blob);
 }
 const dust=new T.InstancedMesh(new T.SphereGeometry(1,6,5),new T.MeshBasicMaterial({color:0x429bbc,transparent:true,opacity:.32}),36);
 for(let i=0;i<36;i++){
    dummy.position.set(4*Math.sin(i*72.2),2.4*Math.cos(i*13.4),-1.8-i%4);
    dummy.scale.setScalar(.018+.012*Math.sin(i*19));dummy.updateMatrix();dust.setMatrixAt(i,dummy.matrix);
 }
 scene.add(dust);
 function update(t,aspect,drug){
   if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}
   proteinMat.color.set(drug==='apixaban'?0x87d8f0:drug==='warfarin'?0xffb7d9:0xa9f6d9);
   const u=Math.min(1,t/.63),approach=u*u*(3-2*u);
   stage.rotation.y=.12*Math.sin(t*4.1)-.32;
   stage.rotation.x=t*.86-.4;stage.rotation.z=.08*Math.sin(6*t);
   ligand.position.set(3.32-2.17*approach,.32*(1-approach),.09);
   ligand.rotation.set(1.2*t,.7*(1-approach),.95*(1-approach));
   beacon.intensity=.6+approach*.9;
   dust.rotation.z=t*.2;
 }
 return {scene,camera,update};
}
