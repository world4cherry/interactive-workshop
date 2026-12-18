// Secondary household props, shared by palette, Workshop and player.
export function buildHouseholdAsset(T,item,[w,d,h]){
 const g=new T.Group();const mat=(color,roughness=.65,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 function mesh(geo,m,x=0,y=0,z=0){const q=new T.Mesh(geo,m);q.position.set(x,y,z);q.castShadow=true;q.receiveShadow=true;g.add(q);return q;}
 function decal(width,depth,y,draw){
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');c.width=512;c.height=384;const ctx=c.getContext('2d');if(!ctx)return;
  draw(ctx,512,384);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const o=mesh(new T.PlaneGeometry(width,depth),new T.MeshStandardMaterial({map:tex,roughness:.68}),0,y,0);o.rotation.x=-Math.PI/2;o.castShadow=false;
 }
 function rounded(P,x,z,r){const a=x/2,b=z/2;P.moveTo(-a+r,-b);P.lineTo(a-r,-b);P.quadraticCurveTo(a,-b,a,-b+r);P.lineTo(a,b-r);P.quadraticCurveTo(a,b,a-r,b);P.lineTo(-a+r,b);P.quadraticCurveTo(-a,b,-a,b-r);P.lineTo(-a,-b+r);P.quadraticCurveTo(-a,-b,-a+r,-b);P.closePath();return P;}
 function plate(x,z,r,y,thick,m,hole){const s=rounded(new T.Shape(),x,z,r);if(hole)s.holes.push(rounded(new T.Path(),...hole));
  const o=mesh(new T.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,curveSegments:8}),m,0,y,0);o.rotation.x=-Math.PI/2;return o;}
 switch(item.kind){
 case 'cup': {
  const r=Math.min(w*.32,d*.47),cx=-w*.14,glaze=mat(0x478677,.26),foot=mat(0xad8165,.86);
  const profile=[[0,.02],[.64,.02],[.80,.07],[.89,.13],[.96,.30],[1,.70],[.99,.94],[.95,.99],[.87,1],[.82,.97],[.83,.91],[.87,.69],[.83,.29],[.75,.15],[.56,.12],[0,.12]];
  mesh(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a*r,b*h)),36),glaze,cx);
  mesh(new T.CylinderGeometry(r*.71,r*.68,h*.045,32),foot,cx,h*.0225);
  const handle=mesh(new T.TorusGeometry(1,.23,12,30),glaze,w*.245,h*.55,0);handle.scale.set(w*.19,h*.28,Math.min(w,d)*.15);
  const band=mesh(new T.TorusGeometry(r*.965,Math.min(r*.040,h*.022),8,32),mat(0xa9c9b2,.28),cx,h*.836);band.rotation.x=Math.PI/2;
  break;
 }
 case 'pencil': {
  const r=Math.min(d,h)*.49,paint=mat(0xd69120,.42),wood=mat(0xdfad72,.86),graphite=mat(0x303130,.7),chrome=mat(0xbec1b5,.29,.65),eraser=mat(0xc96c66,.64);
  function spindle(a,b,l,rr,m,n=12){const o=mesh(new T.CylinderGeometry(rr,l,(b-a)*w,n,1),m,(a+b)*w/2,r,0);o.rotation.z=-Math.PI/2;}
  spindle(-.5,-.415,r*.89,r*.94,eraser);spindle(-.415,-.32,r,r,chrome);spindle(-.32,.325,r,r,paint,6);
  spindle(.325,.457,r,r*.21,wood,12);spindle(.457,.5,r*.21,0,graphite);
  const ring=mat(0x7f8f86,.41,.43);for(const a of [-.406,-.387,-.339])spindle(a,a+.009,r*1.007,r*1.007,ring);
  break;
 }
 case 'tray': {
  const edge=mat(0x774b34,.48),base=mat(0x906446,.54),upper=mat(0xa97852,.55);
  plate(w*.99,d*.99,Math.min(w,d)*.11,0,h*.38,base);
  plate(w,d,Math.min(w,d)*.12,h*.27,h*.61,edge,[w*.89,d*.85,Math.min(w,d)*.079]);
  plate(w*.999,d*.999,Math.min(w,d)*.120,h*.87,h*.13,upper,[w*.91,d*.88,Math.min(w,d)*.085]);
  decal(w*.83,d*.78,h*.382,(c,W,H)=>{c.fillStyle='#946444';c.fillRect(0,0,W,H);for(let j=0;j<142;j++){const y=j*H/142;c.strokeStyle=j%7?'rgba(65,36,23,.16)':'rgba(235,179,115,.27)';c.lineWidth=j%13===0?1.4:.52;c.beginPath();c.moveTo(0,y);for(let x=0;x<=W;x+=8)c.lineTo(x,y+Math.sin(x/63+j*.192)*(2+3*Math.sin(j*.24))+Math.sin(x/31+j)*1.1);c.stroke();}});
  break;
 }
 case 'card': {
  const r=Math.min(w,d)*.045;plate(w,d,r,0,h*.79,mat(0xddcaa2));plate(w*.982,d*.978,r,h*.78,h*.218,mat(0xf6edd5));
  decal(w*.925,d*.916,h,(c,W,H)=>{c.fillStyle='#f6edd5';c.fillRect(0,0,W,H);c.strokeStyle='#b2aa88';c.lineWidth=2;c.strokeRect(16,14,W-32,H-28);c.fillStyle='#31443d';c.font='bold 38px Georgia';c.fillText('FIELD NOTE',37,65);c.font='bold 11px monospace';c.fillText('01 / DESK SERIES',39,92);c.strokeStyle='#a8b3a7';for(let j=0;j<6;j++){const y=130+j*29;c.beginPath();c.moveTo(41,y);c.lineTo(W-39,y);c.stroke();}c.strokeStyle='#ce957c';c.beginPath();c.moveTo(72,113);c.lineTo(72,H-48);c.stroke();c.fillStyle='#a36149';c.fillRect(W-110,37,62,48);c.fillStyle='#fff0dc';c.fillText('No. 07',W-102,66);c.fillStyle='#59685a';c.fillText('OBJECTS / DAILY STUDY',39,H-28);});
  break;
 }
 default:return null;
 }
 return g;
}
