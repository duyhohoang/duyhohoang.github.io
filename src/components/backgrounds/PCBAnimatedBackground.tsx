'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';

/** A single, persistent decorative layer. CSS owns every animation frame. */
export function PCBAnimatedBackground(){
 const pathname=usePathname();
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const update=()=>{if(ref.current)ref.current.dataset.paused=String(document.hidden);};
  update();document.addEventListener('visibilitychange',update);
  return ()=>document.removeEventListener('visibilitychange',update);
 },[]);
 if(pathname.startsWith('/documentation'))return null;
 return <div ref={ref} className="pcb-ambient" aria-hidden="true">
  <div className="pcb-ambient-grid"/>
 </div>;
}
