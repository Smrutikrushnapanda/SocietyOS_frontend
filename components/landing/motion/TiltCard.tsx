'use client';
import { useRef, type ReactNode, type PointerEvent } from 'react';
export default function TiltCard({className,children}:{className:string;children:ReactNode}){
  const ref=useRef<HTMLDivElement>(null);
  const move=(e:PointerEvent<HTMLDivElement>)=>{
    if(e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const r=e.currentTarget.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    ref.current?.style.setProperty('--rx',(0.5-y)*9+'deg');
    ref.current?.style.setProperty('--ry',(x-0.5)*9+'deg');
    ref.current?.style.setProperty('--gx',x*100+'%');
    ref.current?.style.setProperty('--gy',y*100+'%');
  };
  return <div ref={ref} className={className} onPointerMove={move} onPointerLeave={()=>{ref.current?.style.removeProperty('--rx');ref.current?.style.removeProperty('--ry');}}>{children}</div>;
}
