'use client';
import { useEffect, useRef, useState } from 'react';
export default function CountUp({value, suffix='', decimals=0}:{value:number;suffix?:string;decimals?:number}){
  const ref=useRef<HTMLSpanElement>(null);
  const [current,setCurrent]=useState(value);
  useEffect(()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    let frame=0;
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      observer.disconnect();
      const start=performance.now();
      const tick=(now:number)=>{const p=Math.min(1,(now-start)/1050);setCurrent(value*(1-Math.pow(1-p,3)));if(p<1)frame=requestAnimationFrame(tick);};
      frame=requestAnimationFrame(tick);
    },{threshold:.4});
    if(ref.current)observer.observe(ref.current);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);};
  },[value]);
  const format=(n:number)=>n.toLocaleString('en-IN',{minimumFractionDigits:decimals,maximumFractionDigits:decimals})+suffix;
  return <span ref={ref} aria-label={format(value)} style={{fontVariantNumeric:'tabular-nums'}}>{format(current)}</span>;
}
