// The same radial-versus-tangential test is used by Snow and Organize.
export function motionIsTangent(u,v,dx,dy,ratio=2.2){
 return Math.abs(u*dy-v*dx)>ratio*Math.abs(u*dx+v*dy);
}
