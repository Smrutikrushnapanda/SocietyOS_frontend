// Shared dimensions keep the road, landscaped perimeter and camera framing in agreement.
export const campusBounds = { halfX: 9.25, halfZ: 6.45, bottom: -.48, top: 11.65, targetY: 5.5 };
export const campusRoad = { halfX: 7.08, halfZ: 4.35, radius: 1.52, centerZ: -.15 };
export const campusCamera = { x: 2.8, y: 11.85, z: 30 };

export type Loop = {halfX:number;halfZ:number;radius:number;centerZ:number};
export function loopLength({halfX,halfZ,radius}:Loop) {
  return 4*(halfX+halfZ-2*radius)+2*Math.PI*radius;
}
// Smooth, closed, clockwise path. A lane offset follows the same corner centres.
export function sampleLoop(distance:number,loop:Loop) {
  const {halfX:a,halfZ:b,radius:r,centerZ:c}=loop;
  const h=2*(a-r),v=2*(b-r),q=Math.PI*r/2;
  let d=((distance%loopLength(loop))+loopLength(loop))%loopLength(loop);
  const result=(x:number,z:number,dx:number,dz:number)=>({x,z:z+c,heading:Math.atan2(dx,dz)});
  const arc=(x:number,z:number,start:number,t:number)=>{
    const theta=start-t/r;
    return result(x+r*Math.cos(theta),z+r*Math.sin(theta),Math.sin(theta),-Math.cos(theta));
  };
  if(d<h)return result(-a+r+d,b,1,0);d-=h;
  if(d<q)return arc(a-r,b-r,Math.PI/2,d);d-=q;
  if(d<v)return result(a,b-r-d,0,-1);d-=v;
  if(d<q)return arc(a-r,-b+r,0,d);d-=q;
  if(d<h)return result(a-r-d,-b,-1,0);d-=h;
  if(d<q)return arc(-a+r,-b+r,-Math.PI/2,d);d-=q;
  if(d<v)return result(-a,-b+r+d,0,1);d-=v;
  return arc(-a+r,b-r,Math.PI,d);
}
export function offsetLoop(loop:Loop,offset:number):Loop {
  return {...loop,halfX:loop.halfX+offset,halfZ:loop.halfZ+offset,radius:loop.radius+offset};
}
// Project the conservative campus envelope into the camera plane, including birds.
// This is calculated at every rotation angle; it never relies on the front view alone.
export function campusFraming(width:number,height:number,rotation:number) {
  const b=campusBounds;
  const azimuth=Math.atan2(campusCamera.x,campusCamera.z);
  const elevation=Math.atan2(campusCamera.y-b.targetY,Math.hypot(campusCamera.x,campusCamera.z));
  const relative=rotation-azimuth;
  const halfW=Math.max(8.6,Math.abs(Math.cos(relative))*b.halfX+Math.abs(Math.sin(relative))*b.halfZ);
  const halfD=Math.abs(Math.sin(relative))*b.halfX+Math.abs(Math.cos(relative))*b.halfZ;
  const halfY=Math.max(b.top-b.targetY,b.targetY-b.bottom);
  const halfH=halfY*Math.cos(elevation)+halfD*Math.sin(elevation);
  const zoom=Math.min(width*.88/(2*halfW),height*.82/(2*halfH));
  return {zoom,halfW,halfH};
}
