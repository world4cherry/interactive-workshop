// Project all positions onto the same contact plane. A pencil pivots around
// the opposite end, rather than jumping to the pointer or rotating in place.
const D2R=Math.PI/180,R2D=180/Math.PI;
const zOf=point=>point?.z??point?.y;
export const passedIntentSlop=(start,event,pixels=10)=>Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY)>=pixels;
export function nearestTurnAngle(value,reference){return reference+(((value-reference+180)%360+360)%360-180);}
export function beginTipGesture(item,width,grab,band=.62){
 const z=zOf(item),hitZ=zOf(grab);
 if(item?.kind!=='pencil'||![item.x,z,item.angle,grab?.x,hitZ,width].every(Number.isFinite)||width<=0)return null;
 const angle=item.angle,half=width/2,r=angle*D2R,ux=Math.cos(r),uz=Math.sin(r);
 const fraction=((grab.x-item.x)*ux+(hitZ-z)*uz)/half;if(Math.abs(fraction)<band)return null;
 const side=Math.sign(fraction),pivot=Object.freeze({x:item.x-side*half*ux,z:z-side*half*uz});
 const baseX=grab.x-pivot.x,baseZ=hitZ-pivot.z;
 if(Math.hypot(baseX,baseZ)<=width*.12)return null;
 function poseAt(a){const r=a*D2R;return {x:pivot.x+side*half*Math.cos(r),z:pivot.z+side*half*Math.sin(r),angle:a};}
 return {side,pivot,pose(point,reference=angle){
  const x=point?.x,z=zOf(point);if(![x,z].every(Number.isFinite))return null;
  const dx=x-pivot.x,dz=z-pivot.z;if(Math.hypot(dx,dz)<=width*.12)return poseAt(reference);
  const delta=Math.atan2(baseX*dz-baseZ*dx,baseX*dx+baseZ*dz)*R2D;
  return poseAt(nearestTurnAngle(angle+delta,reference));
 }};
}
