'use client';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import { DoubleSide, Shape, type Group, type Mesh, type OrthographicCamera } from 'three';
import { campusCamera, campusRoad, loopLength, offsetLoop, sampleLoop, type Loop } from './campusLayout';
import type { Daylight, Season } from './campusAtmosphere';

type Point=[number,number,number];
type ActivityProps={paused:boolean;daylight:Daylight;season:Season};
function Part({p,s,color,glow=0}:{p:Point;s:Point;color:string;glow?:number}){
  return <mesh position={p}><boxGeometry args={s}/><meshStandardMaterial color={color} roughness={.62} emissive={glow?color:'#000'} emissiveIntensity={glow}/></mesh>;
}

function CarModel({color,lit}:{color:string;lit:boolean}){
  return <>
    <RoundedBox args={[.64,.28,1.24]} radius={.09} smoothness={2} position={[0,.255,0]} castShadow><meshStandardMaterial color={color} metalness={.24} roughness={.28}/></RoundedBox>
    <RoundedBox args={[.51,.23,.68]} radius={.085} smoothness={2} position={[0,.47,-.06]}><meshStandardMaterial color="#344b59" roughness={.22} metalness={.2}/></RoundedBox>
    <Part p={[0,.59,-.07]} s={[.44,.035,.42]} color={color}/>
    {[-.32,.32].flatMap(x=>[-.36,.36].map(z=><mesh key={x+':'+z} position={[x,.14,z]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.135,.135,.10,10]}/><meshStandardMaterial color="#262c30"/></mesh>))}
    {[-.21,.21].map(x=><group key={x}><Part p={[x,.28,.62]} s={[.13,.065,.025]} color="#fff2ce" glow={lit?2:0}/><Part p={[x,.265,-.62]} s={[.13,.06,.025]} color="#b73a39" glow={lit?1.5:0}/></group>)}
    {lit&&<mesh position={[0,.015,.97]} rotation={[-Math.PI/2,0,0]} scale={[.36,.67,1]}><circleGeometry args={[1,20]}/><meshBasicMaterial color="#ffe3a2" opacity={.14} transparent depthWrite={false}/></mesh>}
  </>;
}
function TrafficCar({lane,direction,phase,speed,color,paused,lit}:{lane:number;direction:1|-1;phase:number;speed:number;color:string;paused:boolean;lit:boolean}){
  const path=useMemo(()=>offsetLoop(campusRoad,lane),[lane]);
  const distance=useRef(phase*loopLength(path));
  const initial=useMemo(()=>sampleLoop(phase*loopLength(path),path),[phase,path]);
  const ref=useRef<Group>(null);
  useFrame((_,delta)=>{
    if(paused||!ref.current)return;
    distance.current+=Math.min(delta,.06)*speed*direction;
    const p=sampleLoop(distance.current,path);
    ref.current.position.set(p.x,.09,p.z);ref.current.rotation.y=p.heading+(direction<0?Math.PI:0);
  });
  return <group ref={ref} position={[initial.x,.09,initial.z]} rotation={[0,initial.heading+(direction<0?Math.PI:0),0]}><CarModel color={color} lit={lit}/></group>;
}

function Person({shirt,pants='#263b48',skin='#bd916e',guard=false,walking=false,paused=false,umbrella=false,phase=0}:{shirt:string;pants?:string;skin?:string;guard?:boolean;walking?:boolean;paused?:boolean;umbrella?:boolean;phase?:number}){
  const armL=useRef<Group>(null),armR=useRef<Group>(null),legL=useRef<Group>(null),legR=useRef<Group>(null);
  const torso=useRef<Group>(null),head=useRef<Group>(null),time=useRef(phase);
  useFrame((_,delta)=>{
    if(paused)return;
    time.current+=Math.min(delta,.06);
    const swing=walking?Math.sin(time.current*9)*.47:0;
    if(legL.current)legL.current.rotation.x=swing;
    if(legR.current)legR.current.rotation.x=-swing;
    if(armL.current)armL.current.rotation.x=walking&&!umbrella?-swing*.7:0;
    if(armR.current)armR.current.rotation.x=umbrella?-1.3:walking?swing*.7:guard?-.09+Math.sin(time.current*.6)*.09:0;
    if(torso.current)torso.current.position.y=walking?Math.abs(Math.sin(time.current*9))*.019:0;
    if(head.current&&guard)head.current.rotation.y=Math.sin(time.current*.43)*.32;
  });
  return <group ref={torso}>
    <group ref={legL} position={[-.062,.24,0]}><Part p={[0,-.09,0]} s={[.085,.20,.09]} color={pants}/><Part p={[0,-.202,.027]} s={[.10,.065,.15]} color="#283038"/></group>
    <group ref={legR} position={[.062,.24,0]}><Part p={[0,-.09,0]} s={[.085,.20,.09]} color={pants}/><Part p={[0,-.202,.027]} s={[.10,.065,.15]} color="#283038"/></group>
    <RoundedBox args={[.23,.245,.15]} radius={.04} smoothness={2} position={[0,.36,0]}><meshStandardMaterial color={shirt}/></RoundedBox>
    {guard&&<><Part p={[0,.27,.082]} s={[.22,.038,.026]} color="#263644"/><Part p={[-.064,.414,.085]} s={[.045,.047,.012]} color="#e7c378"/></>}
    <group ref={armL} position={[-.145,.435,0]}><Part p={[0,-.075,0]} s={[.065,.17,.07]} color={shirt}/><mesh position={[0,-.18,0]}><sphereGeometry args={[.04,8,6]}/><meshStandardMaterial color={skin}/></mesh></group>
    <group ref={armR} position={[.145,.435,0]} rotation={[umbrella?-1.3:0,0,0]}><Part p={[0,-.075,0]} s={[.065,.17,.07]} color={shirt}/><mesh position={[0,-.18,0]}><sphereGeometry args={[.04,8,6]}/><meshStandardMaterial color={skin}/></mesh></group>
    <group ref={head} position={[0,.565,0]}>
      <mesh><sphereGeometry args={[.083,12,10]}/><meshStandardMaterial color={skin}/></mesh>
      <mesh position={[0,.061,-.008]}><sphereGeometry args={[.085,12,8,0,Math.PI*2,0,Math.PI*.55]}/><meshStandardMaterial color={guard?'#213b54':'#42332e'}/></mesh>
      {guard&&<Part p={[0,.045,.068]} s={[.17,.025,.10]} color="#213b54"/>}
    </group>
    {umbrella&&<group position={[.15,.72,.05]}><mesh position={[0,-.18,0]}><cylinderGeometry args={[.01,.01,.39,6]}/><meshStandardMaterial color="#46545b"/></mesh><mesh><coneGeometry args={[.30,.115,10]}/><meshStandardMaterial color={shirt} roughness={.55}/></mesh></group>}
  </group>;
}

function Walker({phase,shirt,skin,paused,umbrella,outer=false}:{phase:number;shirt:string;skin:string;paused:boolean;umbrella:boolean;outer?:boolean}){
  const path:Loop=useMemo(()=>({halfX:outer?6.4:5.45,halfZ:.25,radius:.24,centerZ:outer?5.47:2.62}),[outer]);
  const distance=useRef(phase*loopLength(path));
  const initial=useMemo(()=>sampleLoop(phase*loopLength(path),path),[phase,path]);
  const ref=useRef<Group>(null);
  useFrame((_,delta)=>{
    if(paused||!ref.current)return;
    distance.current+=Math.min(delta,.06)*(.46+phase*.18);
    const p=sampleLoop(distance.current,path);
    ref.current.position.set(p.x,.12,p.z);ref.current.rotation.y=p.heading;
  });
  return <group ref={ref} position={[initial.x,.12,initial.z]} rotation={[0,initial.heading,0]}><Person shirt={shirt} skin={skin} walking paused={paused} umbrella={umbrella} phase={phase*10}/></group>;
}
export function CampusStreetLife({paused,daylight,season}:ActivityProps){
  const lit=daylight==='night'||daylight==='evening'||season==='monsoon';
  const rain=season==='monsoon';
  return <>
    <TrafficCar lane={-.43} direction={1} phase={.09} speed={1.05} color="#e1e5df" paused={paused} lit={lit}/>
    <TrafficCar lane={-.43} direction={1} phase={.56} speed={1.05} color="#53776d" paused={paused} lit={lit}/>
    <TrafficCar lane={.43} direction={-1} phase={.19} speed={1.16} color="#314f67" paused={paused} lit={lit}/>
    <TrafficCar lane={.43} direction={-1} phase={.79} speed={1.16} color="#ad7450" paused={paused} lit={lit}/>
    <Walker phase={.11} shirt="#397c79" skin="#b88566" paused={paused} umbrella={rain}/>
    <Walker phase={.39} shirt="#bc7958" skin="#d4ad8a" paused={paused} umbrella={rain}/>
    <Walker phase={.72} shirt="#767a9b" skin="#9e7156" paused={paused} umbrella={rain}/>
    <Walker phase={.25} shirt="#d8b75e" skin="#c28f70" paused={paused} umbrella={rain} outer/>
    <Walker phase={.67} shirt="#557b6c" skin="#9d7054" paused={paused} umbrella={rain} outer/>
    {/* Uniformed guards remain beside the booth and barrier, out of the roadway. */}
    <group position={[1.04,.12,1.65]} rotation={[0,.35,0]}><Person shirt="#7398b6" pants="#26384e" guard paused={paused}/></group>
    <group position={[2.72,.12,1.75]} rotation={[0,-.35,0]}><Person shirt="#7398b6" pants="#26384e" skin="#a57858" guard paused={paused} phase={2}/></group>
  </>;
}

function Bird({index,paused,night}:{index:number;paused:boolean;night:boolean}){
  const body=useRef<Group>(null),left=useRef<Group>(null),right=useRef<Group>(null);
  const time=useRef(index*.2);
  const wing=useMemo(()=>{const s=new Shape();s.moveTo(0,0);s.lineTo(.23,-.04);s.lineTo(.36,-.14);s.lineTo(.14,-.09);s.lineTo(.04,-.11);s.closePath();return s;},[]);
  const color=night?'#b7c9d8':'#4b5c63';
  const side=index===0?0:index%2?1:-1,rank=Math.ceil(index/2);
  useFrame((_,delta)=>{
    if(paused)return;
    time.current+=Math.min(delta,.06);
    const flap=Math.sin(time.current*7+index*.7)*.56;
    if(body.current)body.current.position.y=index*.15+Math.sin(time.current*1.6)*.07;
    if(left.current)left.current.rotation.z=flap;
    if(right.current)right.current.rotation.z=-flap;
  });
  return <group ref={body} scale={1.2} position={[side*rank*.85,index*.15,-rank*.83]}>
    <mesh scale={[.72,.69,1.5]}><sphereGeometry args={[.078,8,6]}/><meshBasicMaterial color={color}/></mesh>
    <group ref={left}><mesh rotation={[-Math.PI/2,0,0]}><shapeGeometry args={[wing]}/><meshBasicMaterial color={color} side={DoubleSide}/></mesh></group>
    <group ref={right}><mesh rotation={[-Math.PI/2,0,Math.PI]}><shapeGeometry args={[wing]}/><meshBasicMaterial color={color} side={DoubleSide}/></mesh></group>
  </group>;
}

export function SkyBirds({paused,daylight,season}:ActivityProps){
  const flock=useRef<Group>(null);
  const progress=useRef(.38);
  const azimuth=Math.atan2(campusCamera.x,campusCamera.z);
  const rightX=Math.cos(azimuth),rightZ=-Math.sin(azimuth);
  const heading=Math.atan2(rightX,rightZ);
  const count=daylight==='night'||season==='monsoon'?3:5;
  useFrame(({camera},delta)=>{
    if(!flock.current)return;
    const cam=camera as OrthographicCamera;
    const halfWidth=(cam.right-cam.left)/(2*cam.zoom);
    // The entire formation must clear the viewport before re-entering on the left.
    const start=-halfWidth-1.2;
    const end=halfWidth+3.2;
    const span=end-start;
    if(!paused)progress.current=(progress.current+Math.min(delta,.06)*1.8/span)%1;
    const x=start+progress.current*span;
    flock.current.position.set(x*rightX-Math.sin(azimuth),10.36+Math.sin(progress.current*Math.PI*2)*.1,x*rightZ-Math.cos(azimuth));
  });
  return <group ref={flock} position={[-2,10.36,-1]} rotation={[0,heading,0]}>
    {Array.from({length:count},(_,i)=><Bird key={i} index={i} paused={paused} night={daylight==='night'}/>)}
  </group>;
}
