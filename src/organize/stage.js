import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as model from './model.js';
import {buildDetailedAsset} from './detailed-assets.js';
import {buildHouseholdAsset} from './household-assets.js';
import {renderThumbnails} from '../snow/thumbnails.js';

const fallback={book:[18,24,3],box:[21,17,10],cup:[9,9,10],pencil:[17,1.2,1.2],tray:[32,23,4],card:[9,6,.5]};
const palette={book:0x376666,box:0xaf8967,cup:0xe1d5c6,pencil:0xc8a054,tray:0x716c61,card:0x8ba5ae};
const m=x=>x*.01;
function oakMap(){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 let seed=78133;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const img=ctx.createImageData(512,256);
 for(let y=0;y<256;y++)for(let x=0;x<512;x++){
  const f=y+3*Math.sin(x*.013+y*.024)+1.3*Math.sin(x*.036);
  const q=2.7*Math.sin(f*.27)+1.7*Math.sin(f*.88)+.85*Math.sin(f*2.05)+(rand()-.5)*4.7;
  const ring=Math.max(0,Math.sin((f+4*Math.sin(x*.009+y*.051))*.47))**8*4.6;
  const light=q-ring+4*Math.sin(y*.034);const i=(y*512+x)*4;
  img.data[i]=186+light*1.5;img.data[i+1]=143+light*1.36;img.data[i+2]=102+light*1.1;img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);
 for(let i=0;i<19;i++){
  const y=rand()*256,a=rand()*430;
  ctx.strokeStyle=i%3?'rgba(103,61,34,.10)':'rgba(255,233,193,.16)';ctx.lineWidth=.45+rand()*.9;
  ctx.beginPath();ctx.moveTo(a,y);ctx.bezierCurveTo(a+18,y+2,a+35,y-4,a+70+rand()*90,y-2);ctx.stroke();
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

export function makeOrganizeStage(canvas,doc,{editor=false}={}){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setClearColor(0xd2dcd7);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=.98;renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
 const surfaces=doc.surfaces;let current=doc.items,tops=false,disposed=false,focus=null;
 const boards=new Map(), nodes=new Map(),rt=new T.Raycaster(),ndc=new T.Vector2(),pointer=new T.Vector3(),target=new T.Vector3();
 const loX=Math.min(...surfaces.map(s=>s.x-s.w/2)), hiX=Math.max(...surfaces.map(s=>s.x+s.w/2));
 const loZ=Math.min(...surfaces.map(s=>s.z-s.d/2)), hiZ=Math.max(...surfaces.map(s=>s.z+s.d/2));
 const span=Math.max(.35,m(Math.max(hiX-loX,hiZ-loZ))), maxY=Math.max(...surfaces.map(s=>s.y));
 const worktopView=surfaces.length===1||(maxY>=40&&maxY-Math.min(...surfaces.map(s=>s.y))<=14);
 const orbitRadius=span*Math.hypot(.44,1.65),defaultYaw=Math.atan2(.44,1.65);
 let orbitYaw=defaultYaw,orbitPitch=Math.atan2(span*(worktopView?1.07:.60),orbitRadius);
 target.set(m((loX+hiX)/2),m(maxY)*(worktopView?.92:.45),m((loZ+hiZ)/2));
 const mat=(c,r=.78)=>new T.MeshStandardMaterial({color:c,roughness:r});
 const grainOak=oakMap(),wood=mat(grainOak?0xffffff:0xb7976f,.72),edge=mat(0x74523b),body=mat(0x455951,.72),white=mat(0xe0d9cc);wood.map=grainOak;
 const band=mat(0x9f7953,.6),hardware=new T.MeshStandardMaterial({color:0xbe985f,roughness:.47,metalness:.37});
 const box=(w,h,d,material,x=0,y=0,z=0)=>{
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
 };
 scene.add(new T.HemisphereLight(0xe7f2ee,0x9d8473,1.24));
 const light=new T.DirectionalLight(0xffead5,2.6);
 const fill=new T.DirectionalLight(0xdcecff,.54);fill.position.copy(target).add(new T.Vector3(span,span*.9,-span));scene.add(fill);
 light.position.copy(target).add(new T.Vector3(-span*.8,span*2,span*1.2));
 light.target.position.copy(target);light.castShadow=true;
 Object.assign(light.shadow.camera,{left:-span,right:span,top:span,bottom:-span,far:span*5});
 light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.0022;light.shadow.bias=-.00012;light.shadow.radius=2.4;scene.add(light,light.target);
 const floor=new T.Mesh(new T.PlaneGeometry(span*18,span*18),mat(0xd5ddd7,.94));floor.rotation.x=-Math.PI/2;floor.position.set(target.x,-.0018,target.z);scene.add(floor);
 const wallZ=m(loZ)-span*.58;
 const wall=new T.Mesh(new T.PlaneGeometry(span*18,Math.max(3,span*6)),mat(0xe0ddd4,.96));
 wall.position.set(target.x,Math.max(3,span*6)/2,wallZ);wall.receiveShadow=true;scene.add(wall);
 floor.receiveShadow=true;
 const skirting=box(span*18,.045,.012,mat(0xc7c2b4),target.x,.0225,wallZ+.006);
 skirting.castShadow=false;scene.add(skirting);
 const soft=document.createElement('canvas');soft.width=128;soft.height=128;
 const softCtx=soft.getContext('2d');let shadeTexture=null;
 if(softCtx){
  const paint=softCtx.createRadialGradient(64,64,0,64,64,64);
  paint.addColorStop(0,'rgba(27,44,39,.36)');paint.addColorStop(.48,'rgba(27,44,39,.23)');paint.addColorStop(.77,'rgba(27,44,39,.07)');paint.addColorStop(1,'rgba(27,44,39,0)');
  softCtx.fillStyle=paint;softCtx.fillRect(0,0,128,128);
  shadeTexture=new T.CanvasTexture(soft);shadeTexture.colorSpace=T.SRGBColorSpace;
 }
 const softShadow=(x,z,w,d,opacity)=>{if(!shadeTexture)return;
  const q=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadeTexture,transparent:true,opacity,depthWrite:false,toneMapped:false}));
  q.rotation.x=-Math.PI/2;q.position.set(x,-.0015,z);scene.add(q);
 };
 softShadow(target.x+span*.10,target.z+span*.06,span*1.48,Math.max(span*.52,m(hiZ-loZ)*1.8),.43);

 // Reuse the landing marker on every frame. It lives on the target surface,
 // while the held object is displayed higher without changing its collision pose.
 const landing=new T.Group(); landing.name='Lift landing footprint';landing.visible=false;scene.add(landing);
 const footprint=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
  color:0x53987c,transparent:true,opacity:.29,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2
 }));
 footprint.rotation.x=-Math.PI/2;footprint.renderOrder=5;landing.add(footprint);
 const border=new T.LineLoop(new T.BufferGeometry().setFromPoints([
  new T.Vector3(-.5,.00035,-.5),new T.Vector3(.5,.00035,-.5),
  new T.Vector3(.5,.00035,.5),new T.Vector3(-.5,.00035,.5)
 ]),new T.LineBasicMaterial({color:0x16654a,transparent:true,opacity:.98,depthTest:false,toneMapped:false}));
 border.renderOrder=7;landing.add(border);
 const liftShade=shadeTexture?new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
  map:shadeTexture,transparent:true,opacity:.58,depthWrite:false,toneMapped:false
 })):null;
 if(liftShade){liftShade.rotation.x=-Math.PI/2;liftShade.position.set(.10,-.00025,.18);liftShade.scale.set(1.72,1.85,1);liftShade.renderOrder=4;landing.add(liftShade);}
 let stageLift=null;
 const glints=[];
 let impactFrame=0;
 function impact(p){
  const e=glints.find(o=>!o.mesh.visible)??(glints.length<4?newImpact():glints[0]);
  e.mesh.position.set(m(p.x),m(p.y)+.002,m(p.z));e.mesh.visible=true;e.t=performance.now();
  if(!impactFrame)impactFrame=requestAnimationFrame(drawImpact);
 }
 function newImpact(){
  const mesh=new T.Mesh(new T.RingGeometry(.011,.013,36),new T.MeshBasicMaterial({color:0xd2944c,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
  mesh.rotation.x=-Math.PI/2;mesh.renderOrder=7;scene.add(mesh);const e={mesh,t:0};glints.push(e);return e;
 }
 function drawImpact(t){
  impactFrame=0;if(disposed)return;let active=false;
  for(const e of glints)if(e.mesh.visible){
   const life=(t-e.t)/125;
   if(life>=1){e.mesh.visible=false;continue;}
   active=true;e.mesh.scale.setScalar(1.1+life*.58);e.mesh.material.opacity=.57*(1-life);
  }
  renderer.render(scene,camera);if(active)impactFrame=requestAnimationFrame(drawImpact);
 }
 const legs=new Map();
 for(const s of surfaces){
   const x=m(s.x),z=m(s.z),y=m(s.y),w=m(s.w),d=m(s.d);
   const parts=new T.Group();
   const board=new T.Mesh(new RoundedBoxGeometry(w,.02,d,2,Math.min(.003,w*.09,d*.09)),wood);
   board.position.set(x,y-.01,z);board.castShadow=board.receiveShadow=true;parts.add(board);
   const bevelLine=box(w*.962,.0016,.0006,band,x,y-.014,z+d*.5001);parts.add(bevelLine);
   if(y>.18)for(const sx of [-1,1])for(const sz of [-1,1]){
    const px=x+sx*w*.465,pz=z+sz*d*.445,k=px.toFixed(4)+'/'+pz.toFixed(4);
    const prior=legs.get(k);
    if(!prior||prior.y<y)legs.set(k,{y,x:px,z:pz});
    const screw=new T.Mesh(new T.CylinderGeometry(.003,.003,.002,10),hardware);screw.position.set(px,y-.001,pz);parts.add(screw);
   }
   scene.add(parts);boards.set(s.id,parts);
 }
 for(const l of legs.values()){
  const h=l.y-.011;const post=new T.Mesh(new RoundedBoxGeometry(.022,h,.022,2,.0028),body);post.position.set(l.x,h/2,l.z);post.castShadow=post.receiveShadow=true;scene.add(post);
  scene.add(box(.0225,.021,.0225,hardware,l.x,.011,l.z));softShadow(l.x,l.z,.15,.17,.78);
 }
 const dims=kind=>{
  const p=model.prefabs?.[kind];
  return p&&Number.isFinite(p.w)&&Number.isFinite(p.d)&&Number.isFinite(p.h)?[p.w,p.d,p.h]:fallback[kind]||fallback.box;
 };
 const object=item=>{
  const dimsM=dims(item.kind).map(m),[w,d,h]=dimsM;
  const detailed=buildDetailedAsset(T,item,dimsM)??buildHouseholdAsset(T,item,dimsM);
  if(detailed)return detailed;
  const g=new T.Group();g.add(box(w,h,d,mat(palette[item.kind]??0x77776f),0,h/2));return g;
 };
 // The rendered prop itself is the selection hint; never draw a 3D bounding box.
 const glow=new T.Color(0xb3d1bd);
 const make=item=>{
  const g=object(item),mats=new Map();
  g.traverse(n=>{if(n.material?.emissive&&!mats.has(n.material))mats.set(n.material,n.material.emissive.clone());});
  scene.add(g);return {g,mats,emphasis:false,kind:item.kind};
 };
 function supportHeight(item){if(Number.isFinite(item.dropHeight))return item.dropHeight;return model.supportHeight(doc,current,item.support)??0;}
 const clear=n=>{scene.remove(n.g);n.g.traverse(x=>{x.geometry?.dispose();if(x.material&&![wood,edge,body,white].includes(x.material)){x.material.map?.dispose();x.material.bumpMap?.dispose();x.material.dispose();}});};
 function render({items=current,selected=null,preview=null}={}){
  if(disposed)return;
  current=items;const ids=new Set(items.map(q=>q.id));
  for(const [id,n] of nodes)if(!ids.has(id)){clear(n);nodes.delete(id);}
  landing.visible=false;stageLift=null;
  for(const item of items){
   let n=nodes.get(item.id);
   if(!n||n.kind!==item.kind){if(n)clear(n);n=make(item);nodes.set(item.id,n);}
   const p=preview?.id===item.id?{...item,...preview}:item;
   n.g.visible=!focus||model.supportHeight(doc,current,p.support)<=(surfaces.find(s=>s.id===focus)?.y??Infinity)+.001;
   const elevated=n.g.visible&&preview?.id===item.id&&p.lifted===true;
   const floorY=m(supportHeight(p)),theta=-p.angle*Math.PI/180||0;
   n.g.position.set(m(p.x),floorY+.0004+(elevated?.105:0),m(p.z));n.g.rotation.y=theta;
   const emphasis=item.id===selected&&!elevated;
   if(n.emphasis!==emphasis){n.emphasis=emphasis;for(const [material,normal] of n.mats){
    material.emissive.copy(normal);if(emphasis)material.emissive.lerp(glow,.048);
   }}
   if(elevated){
    const [w,d]=dims(p.kind).map(m);
    stageLift={id:p.id,landingY:floorY*100,modelY:n.g.position.y*100,valid:p.valid!==false};
    landing.position.set(m(p.x),floorY+.0012,m(p.z));landing.rotation.y=theta;
    landing.scale.set(w+.006,1,d+.006);landing.visible=true;
    footprint.material.color.set(p.valid===false?0xbe5040:0x569b7e);
    border.material.color.set(p.valid===false?0x9a291c:0x1d6545);
   }
  }
  renderer.render(scene,camera);
 }
 function resize(){
  if(disposed)return;
  const rect=canvas.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height),a=w/h;
  renderer.setPixelRatio(Math.min(canvas.ownerDocument.defaultView?.devicePixelRatio||1,1.6));renderer.setSize(w,h,false);
  const t=worktopView?span*Math.max(.52,.60/a):span*Math.max(a<1?.92:.76,.70/a)+m(maxY)*.23;
  camera.left=-t*a;camera.right=t*a;camera.top=t;camera.bottom=-t;
  if(tops){camera.up.set(0,0,-1);camera.position.copy(target).add(new T.Vector3(0,span*3,0));}
  else{camera.up.set(0,1,0);camera.position.copy(target).add(new T.Vector3(Math.sin(orbitYaw)*orbitRadius,Math.tan(orbitPitch)*orbitRadius,Math.cos(orbitYaw)*orbitRadius));}
  camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  renderer.render(scene,camera);
 }
 function eventRay(e){
  const rect=canvas.getBoundingClientRect();
  ndc.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
  rt.setFromCamera(ndc,camera);return rt.ray;
 }
 function pick(e){
  eventRay(e);let best=null,t=Infinity;
  for(const [id,n] of nodes)if(n.g.visible)for(const hit of rt.intersectObjects(n.g.children,true))
    if(hit.distance<t){t=hit.distance;best=id;}
  // Slightly enlarge tiny pencil/card targets on touch without inflating collision bounds.
  if(best===null){let d=e.pointerType==='touch'?18:8;
   for(const q of current){if(!nodes.get(q.id)?.g.visible)continue;const p=screen(q.x,q.z,supportHeight(q)+dims(q.kind)[2]/2),dist=Math.hypot(p.x-e.clientX,p.y-e.clientY);if(dist<d){d=dist;best=q.id;}}
  }return best;
 }
 function project(e,heightCm=0){
  const ray=eventRay(e),plane=new T.Plane(new T.Vector3(0,1,0),-m(heightCm));
  return ray.intersectPlane(plane,pointer)?{x:pointer.x*100,z:pointer.z*100}:null;
 }
 function screen(x,z,y=0){
  const p=new T.Vector3(m(x),m(y),m(z)).project(camera),r=canvas.getBoundingClientRect();
  return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};
 }
 let thumbs=null;
 function thumbnails(){
  if(thumbs)return thumbs;
  const previews=Object.fromEntries(Object.keys(model.prefabs).map(kind=>[kind,object({id:'preview-'+kind,kind})]));
  try{thumbs=renderThumbnails(renderer,null,previews,{transparent:true,padding:.54,angle:[4.4,5.7,8.8],studio:true});return thumbs;}
  finally{for(const g of Object.values(previews))g.traverse(n=>{n.geometry?.dispose();if(n.material&&![wood,edge,body,white].includes(n.material)){n.material.map?.dispose();n.material.dispose();}});}
 }
 function dispose(){
  disposed=true;cancelAnimationFrame(impactFrame);const materials=new Set(),textures=new Set();
  scene.traverse(x=>{x.geometry?.dispose();if(x.material)materials.add(x.material);});
  for(const material of materials){for(const name of ['map','bumpMap','roughnessMap'])if(material[name])textures.add(material[name]);material.dispose();}
  for(const texture of textures)texture.dispose();renderer.dispose();
 }
 resize();render();
 return {render,pick,project,screen,resize,impact,readLift:()=>stageLift?{...stageLift}:null,orbitBy(dx,dy){if(tops||!Number.isFinite(dx)||!Number.isFinite(dy))return false;
  orbitYaw=Math.max(-.93,Math.min(.93,orbitYaw-dx*.006));
  orbitPitch=Math.max(.22,Math.min(1.27,orbitPitch+dy*.005));resize();return true;
 },changeView(){tops=!tops;resize();return tops;},viewHeight:supportHeight,thumbnails,setLayer(id,draw=true){focus=id;const y=surfaces.find(s=>s.id===id)?.y??Infinity;for(const s of surfaces)boards.get(s.id).visible=s.y<=y;if(draw)render();},dispose};
}
