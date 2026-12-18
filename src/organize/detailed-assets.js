// Procedural, scale-accurate adult household props; no external assets; optional browser canvas print detail.
export function buildDetailedAsset(T,item,dims){
  if(!['book','box'].includes(item.kind)) return null;
  const [w,d,h]=dims;
  if(![w,d,h].every(v=>Number.isFinite(v)&&v>0)) return null;
  const root=new T.Group();
  root.name=item.kind==='book'?'Clothbound book':'Lidded linen storage box';
  let hash=2166136261;
  for(const ch of String(item.id??item.kind))hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;
  const palette=item.kind==='book'?[0x254c46,0x344759,0x784439,0x7d652e,0x45464c]:[0x8a7c66,0x596a60,0x988875,0x607584];
  const base=new T.Color(palette[hash%palette.length]);
  const c=(delta=0)=>base.clone().lerp(new T.Color(delta>0?0xe5ddd1:0x191c20),Math.abs(delta));
  const P=(color,roughness=.87,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const add=(name,geo,mat,x,y,z)=>{
    const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.position.set(x,y,z);
    mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);return mesh;
  };
  const plain=(n,w,h,d,p,x,y,z)=>add(n,new T.BoxGeometry(w,h,d),p,x,y,z);
  function round(n,W,D,H,R,b,p,x,y,z){
    b=Math.min(b,H*.23,W*.08,D*.08);
    const a=W/2-b,o=D/2-b,r=Math.min(R,a*.8,o*.8);
    const s=new T.Shape();
    s.moveTo(-a+r,-o);s.lineTo(a-r,-o);s.quadraticCurveTo(a,-o,a,-o+r);
    s.lineTo(a,o-r);s.quadraticCurveTo(a,o,a-r,o);
    s.lineTo(-a+r,o);s.quadraticCurveTo(-a,o,-a,o-r);
    s.lineTo(-a,-o+r);s.quadraticCurveTo(-a,-o,-a+r,-o);
    const g=new T.ExtrudeGeometry(s,{depth:H-2*b,steps:1,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:1,curveSegments:3});
    g.rotateX(-Math.PI/2);add(n,g,p,x,y+b,z);
  }
  function graphic(name,width,height,paint,pos,flat=false){
    if(!globalThis.document?.createElement)return false;
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.max(64,Math.round(512*height/width));
    const ctx=canvas.getContext('2d');if(!ctx)return false;
    paint(ctx,canvas.width,canvas.height);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mesh=add(name,new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map,roughness:.91}),...pos);
    if(flat)mesh.rotation.x=-Math.PI/2;
    mesh.castShadow=false;
    return true;
  }
  function cloth(ctx,X,Y,color,amp=.16){
    let st=hash;
    const rng=()=>((st=(Math.imul(st,1664525)+1013904223)>>>0)/4294967296);
    ctx.fillStyle='#'+color.getHexString();ctx.fillRect(0,0,X,Y);
    for(let i=0;i<X;i+=2){ctx.fillStyle='rgba(255,246,215,'+(amp*rng())+')';ctx.fillRect(i,0,1,Y);}
    for(let i=0;i<Y;i+=2){ctx.fillStyle='rgba(23,17,11,'+(amp*rng())+')';ctx.fillRect(0,i,X,1);}
    for(let i=0;i<2200;i++){
      ctx.fillStyle=rng()<.5?'rgba(250,241,220,.14)':'rgba(23,17,13,.18)';
      ctx.fillRect(X*rng(),Y*rng(),1+4*rng(),1);
    }
  }
  function printBook(ctx,X,Y){
    cloth(ctx,X,Y,c(-.07));
    const names=[['FIELD','NOTES'],['SLOW','SUNDAY'],['NORTH','ATLAS'],['ROOM','STUDIES'],['COASTAL','FORMS']];
    const words=names[hash%names.length],gold='#e6c995',pale='#f0e2c5';
    ctx.strokeStyle=gold;ctx.lineWidth=2.25;ctx.strokeRect(22,20,X-44,Y-40);
    ctx.strokeStyle='#b29870';ctx.lineWidth=1;ctx.strokeRect(30,28,X-60,Y-56);
    ctx.fillStyle='#d2ba91';ctx.font='600 13px sans-serif';ctx.fillText('STUDIO EDITIONS  /  '+String(1+hash%25).padStart(2,'0'),54,56);
    ctx.fillStyle=pale;ctx.font='bold 49px Georgia,serif';ctx.fillText(words[0],50,Y*.42);ctx.fillText(words[1],50,Y*.60);
    ctx.strokeStyle=gold;ctx.lineWidth=1.4;
    const x=X*.79,y=Y*.57;
    for(let k=0;k<10;k++){
      ctx.beginPath();ctx.ellipse(x,y-k*5,26+k*3,22+k*3,(k-4)*.14,0,Math.PI*2);ctx.stroke();
    }
    ctx.fillStyle=gold;ctx.fillRect(50,Y*.75,114,2);
    ctx.font='600 12px sans-serif';ctx.fillText('SELECTED WORKS   •   VOL. '+(1+hash%8),50,Y*.85);
  }
  if(item.kind==='book'){
    const cover=P(c()),spine=P(c(-.09)),paper=P(0xe9dfc7,.96),line=P(0xcec1a6,.95),ink=P(0xb4a282,.78,.08);
    const t=h*.10,pw=w*.949,pd=d*.955,dx=w*.009;
    round('Lower cover',w,d,t,d*.018,h*.016,cover,0,0,0);
    round('Upper cover',w,d,t-.00003,d*.018,h*.016,cover,0,h-t,0);
    round('Text block',pw,pd,h-2*t,d*.012,h*.007,paper,dx,t,0);
    round('Cloth spine',w*.058,d*.985,h*.9,d*.016,h*.035,spine,-w*.467,h*.05,0);
    for(let i=1;i<6;i++){
      const y=t+(h-2*t)*i/6;
      plain('Fore-edge page separation',.00022,h*.010,pd*.94,line,dx+pw*.5,y,0);
      for(const z of [-1,1])plain('Page edge separation',pw*.90,h*.010,.00022,line,dx,y,z*pd*.5);
    }
    for(const z of [-.34,.34])plain('Spine foil rule',w*.031,h*.0016,d*.008,ink,-w*.464,h-.0001,d*z);
    if(!graphic('Printed linen cover and foil artwork',w*.972,d*.961,printBook,[w*.005,h,0],true)){
      plain('Cover title rule 1',w*.38,.00004,d*.012,ink,w*.045,h-.00002,-d*.15);
      plain('Cover title rule 2',w*.24,h*.0017,d*.008,ink,w*.045,h-.0001,-d*.09);
    }
  }else{
    const body=P(c()),rim=P(c(.10)),seam=P(c(-.26)),stitch=P(c(.29)),label=P(0xbfb4a1,.95);
    round('Linen-wrapped case',w*.965,d*.961,h*.82,d*.026,h*.018,body,0,0,0);
    round('Dark lid joint',w*.977,d*.976,h*.053,d*.027,h*.008,seam,0,h*.779,0);
    round('Rounded slip lid',w,d,h*.175-.00003,d*.031,h*.020,rim,0,h*.825,0);
    if(!graphic('Linen lid print and stitched perimeter',w*.979,d*.969,(ctx,X,Y)=>{
      cloth(ctx,X,Y,c(.13),.24);
      ctx.strokeStyle='#c9b99c';ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.strokeRect(17,16,X-34,Y-32);
      ctx.setLineDash([]);ctx.strokeStyle='rgba(47,36,28,.39)';ctx.lineWidth=2;ctx.strokeRect(11,10,X-22,Y-20);
      ctx.fillStyle='#bfb096';ctx.fillRect(X*.08,Y*.77,X*.25,Y*.115);
      ctx.fillStyle='#514a3e';ctx.font='600 15px sans-serif';ctx.fillText('LINEN  /  0'+(1+hash%8),X*.095,Y*.845);
    },[0,h,0],true)){
      plain('Lid inset',w*.91,.00003,d*.89,rim,0,h-.000015,0);
    }
    for(const z of [-1,1]){
      plain('Top stitch welt',w*.84,h*.011,.00055,stitch,0,h*.87,z*d*.497);
      plain('Base welt',w*.86,h*.015,.00050,seam,0,h*.084,z*d*.48);
    }
    for(const x of [-1,1]){
      plain('Top end stitching',.00055,h*.011,d*.83,stitch,x*w*.497,h*.87,0);
      plain('Wrapped corner seam',.00052,h*.66,d*.008,seam,x*w*.481,h*.405,d*.36);
    }
    plain('Label holder edge',w*.25,h*.24,d*.006,seam,0,h*.465,d*.484);
    if(!graphic('Recessed index card',w*.223,h*.173,(ctx,X,Y)=>{
      ctx.fillStyle='#e0d5bf';ctx.fillRect(0,0,X,Y);
      ctx.fillStyle='#635849';ctx.font='600 76px sans-serif';ctx.fillText('BOX 0'+(1+hash%8),26,Y*.70);
      ctx.fillStyle='#867562';ctx.fillRect(X*.59,Y*.32,X*.34,8);
    },[0,h*.465,d*.491]))plain('Label insert',w*.21,h*.17,d*.004,label,0,h*.465,d*.489);
    const leather=P(c(-.47),.71),brass=P(0xb08e5d,.43,.58);
    plain('Leather handle backing',w*.26,h*.123,d*.006,leather,0,h*.707,d*.482);
    const handlePath=new T.CatmullRomCurve3([
      new T.Vector3(-w*.093,0,0),new T.Vector3(-w*.049,-h*.055,d*.005),
      new T.Vector3(w*.049,-h*.055,d*.005),new T.Vector3(w*.093,0,0),
    ]);
    add('Folded leather pull loop',new T.TubeGeometry(handlePath,12,d*.008,5,false),leather,0,h*.70,d*.484);
    for(const side of [-1,1])plain('Brass pull stud',w*.025,h*.06,d*.003,brass,side*w*.105,h*.705,d*.494);
  }
  return root;
}
