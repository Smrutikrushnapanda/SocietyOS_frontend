'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Matrix4, Vector3, Shape, Path, type InstancedMesh } from 'three';
import { RoundedBox } from '@react-three/drei';
import { seasonColors, type Daylight, type Season } from './campusAtmosphere';
import {campusRoad, offsetLoop, loopLength, sampleLoop, type Loop} from './campusLayout';

type Point = [number, number, number];
type Box = {p:Point; s:Point};
type Layer = 'stone'|'dark'|'trim'|'glass'|'lit'|'balcony'|'wood'|'roof';
type Layers = Record<Layer,Box[]>;
const colors: Record<Layer,string> = {stone:'#e2ded0',dark:'#4c5c59',trim:'#f1eee4',glass:'#427079',lit:'#d5a76a',balcony:'#779a99',wood:'#9d7755',roof:'#526b65'};

function towerLayers(width:number,depth:number,floors:number): Layers {
  const layers:Layers={stone:[],dark:[],trim:[],glass:[],lit:[],balcony:[],wood:[],roof:[]};
  const add=(layer:Layer,p:Point,s:Point)=>layers[layer].push({p,s});
  const h=floors*.62+.74;
  add('stone',[0,h/2,0],[width,h,depth]);
  add('dark',[0,.31,0],[width+.15,.62,depth+.12]);
  add('trim',[0,h+.04,0],[width+.24,.17,depth+.22]);
  add('roof',[0,h+.16,0],[width*.78,.16,depth*.83]);
  add('dark',[0,h+.37,-.22],[width*.37,.45,depth*.42]);
  add('trim',[0,h+.63,-.22],[width*.43,.13,depth*.49]);
  // Architectural vertical fins and continuous glass balcony bands.
  for(const side of [-1,1]){
    const z=side*(depth/2+.045);
    for(const x of [-width*.46,width*.46]) add('trim',[x,h/2,z],[.17,h,.16]);
    add('wood',[width*.13,h/2,z],[.24,h,.1]);
    add('dark',[-width*.13,h/2,z],[.18,h,.13]);
    for(let i=0;i<floors;i++){
      const y=.77+i*.62;
      add('trim',[0,y-.09,z],[width+.14,.085,.25]);
      for(let j=0;j<4;j++){
        const x=(j-1.5)*width*.22;
        add('dark',[x,y+.19,z],[width*.19,.43,.055]);
        add((i*7+j*3+(side===1?1:0))%5<2?'lit':'glass',[x,y+.19,z+side*.035],[width*.155,.37,.035]);
      }
      for(const x of [-width*.27,width*.28]){
        add('trim',[x,y-.055,z+side*.22],[width*.39,.085,.48]);
        add('balcony',[x,y+.095,z+side*.43],[width*.37,.19,.055]);
        add('dark',[x,y+.205,z+side*.43],[width*.39,.028,.045]);
      }
    }
  }
  for(const side of [-1,1]){
    const x=side*(width/2+.045);
    for(let i=0;i<floors;i++){
      const y=.96+i*.62;
      add('trim',[x,y-.28,0],[.15,.075,depth+.05]);
      for(let j=0;j<3;j++){
        const z=(j-1)*depth*.28;
        add('dark',[x,y,z],[.06,.43,depth*.21]);
        add((i+j*2)%4===0?'lit':'glass',[x+side*.035,y,z],[.035,.35,depth*.17]);
      }
    }
  }
  add('glass',[0,.36,depth/2+.08],[width*.27,.52,.09]);
  add('trim',[0,.72,depth/2+.27],[width*.43,.12,.5]);
  return layers;
}
function Batch({boxes,color,emissive,glow=0}: {boxes:Box[];color:string;emissive?:string;glow?:number}) {
  const ref=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const mesh=ref.current;if(!mesh)return;
    const matrix=new Matrix4(),scale=new Vector3(),position=new Vector3();
    boxes.forEach(({p,s},i)=>{scale.set(...s);position.set(...p);matrix.makeScale(scale.x,scale.y,scale.z);matrix.setPosition(position);mesh.setMatrixAt(i,matrix);});
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[boxes]);
  return <instancedMesh ref={ref} args={[undefined,undefined,boxes.length]} castShadow receiveShadow>
    <boxGeometry args={[1,1,1]}/><meshStandardMaterial color={color} roughness={.75} metalness={.06} emissive={emissive || '#000000'} emissiveIntensity={glow}/>
  </instancedMesh>;
}
function Block({p,s,color,roughness=.78,glow=0}: {p:Point;s:Point;color:string;roughness?:number;glow?:number}) {
  return <mesh position={p} castShadow receiveShadow><boxGeometry args={s}/><meshStandardMaterial color={color} roughness={roughness} emissive={glow?color:'#000'} emissiveIntensity={glow}/></mesh>;
}
function Tower({x,z,floors,width,daylight}: {x:number;z:number;floors:number;width:number;daylight:Daylight}) {
  const layers=useMemo(()=>towerLayers(width,2.25,floors),[width,floors]);
  const lit=daylight==='night'||daylight==='evening';
  return <group position={[x,0,z]}>
    {Object.entries(layers).map(([name,boxes])=><Batch key={name} boxes={boxes} color={name==='lit'?(lit?'#f5cb83':colors.glass):colors[name as Layer]} emissive={name==='lit'&&lit?'#ffb956':undefined} glow={name==='lit'&&lit?(daylight==='night'?1.15:.4):0}/>)}
  </group>;
}
function Tree({x,z,scale=1,season}: {x:number;z:number;scale?:number;season:Season}) {
  return <group position={[x,.075,z]} scale={scale}>
    <mesh position={[0,.49,0]} castShadow><cylinderGeometry args={[.055,.095,.98,7]}/><meshStandardMaterial color="#78604a"/></mesh>
    {[[0,.95,0,.42],[-.2,.77,.1,.3],[.2,.8,-.05,.32],[0,1.17,0,.33]].map(([a,b,c,r],i)=><mesh key={i} position={[a,b,c]} castShadow><icosahedronGeometry args={[r,1]}/><meshStandardMaterial color={new Color(seasonColors[season]).multiplyScalar(1+i*.065)}/></mesh>)}
  </group>;
}
function Lamp({x,z,lit}: {x:number;z:number;lit:boolean}) {
  return <group position={[x,0,z]}>
    <Block p={[0,.08,0]} s={[.24,.16,.24]} color="#60716c"/>
    <mesh position={[0,1.03,0]} castShadow><cylinderGeometry args={[.035,.055,2,8]}/><meshStandardMaterial color="#37464a" metalness={.5}/></mesh>
    <Block p={[.19,2.02,0]} s={[.42,.065,.07]} color="#37464a"/>
    <Block p={[.37,1.98,0]} s={[.28,.1,.18]} color="#37464a"/>
    <Block p={[.37,1.91,0]} s={[.23,.045,.14]} color={lit?'#ffdb9c':'#d6e5df'} glow={lit?2.2:0}/>
    {lit && <><pointLight position={[.37,1.8,0]} color="#ffd69a" intensity={2.8} distance={3.1} decay={2}/><mesh position={[.37,1.91,0]}><sphereGeometry args={[.19,12,8]}/><meshBasicMaterial color="#ffd68c" transparent opacity={.2} depthWrite={false}/></mesh><mesh position={[.37,1.91,0]}><sphereGeometry args={[.085,10,8]}/><meshBasicMaterial color="#fff2cf"/></mesh></>}
    {lit && <mesh rotation={[-Math.PI/2,0,0]} position={[.37,.115,0]}><circleGeometry args={[.67,24]}/><meshBasicMaterial color="#ffc46a" transparent opacity={.20} depthWrite={false}/></mesh>}
  </group>;
}
// Rounded, fully enclosed road and paths rather than a road cut at the platform edge.
function traceLoop(path:Shape|Path,loop:Loop,reverse=false){
  const length=loopLength(loop),n=100;
  for(let i=0;i<n;i++){const p=sampleLoop(length*(reverse?-i:i)/n,loop);if(i===0)path.moveTo(p.x,-p.z);else path.lineTo(p.x,-p.z);}
  path.closePath();
}
function GroundSlab({width,depth,y,height,color}:{width:number;depth:number;y:number;height:number;color:string}){
  const shape=useMemo(()=>{
    const outline=new Shape();
    traceLoop(outline,{halfX:width/2-.045,halfZ:depth/2-.045,radius:.60,centerZ:0});
    return outline;
  },[width,depth]);
  const options=useMemo(()=>({depth:height-.05,bevelEnabled:true,bevelSize:.04,bevelThickness:.025,bevelSegments:2,steps:1,curveSegments:10}),[height]);
  return <mesh position={[0,y,0]} rotation={[-Math.PI/2,0,0]} receiveShadow>
    <extrudeGeometry args={[shape,options]}/><meshStandardMaterial color={color} roughness={.9}/>
  </mesh>;
}
function Ring({outer,inner,y,color,roughness=.8}:{outer:number;inner:number;y:number;color:string;roughness?:number}){
  const shape=useMemo(()=>{
    const s=new Shape();traceLoop(s,offsetLoop(campusRoad,outer));
    const h=new Path();traceLoop(h,offsetLoop(campusRoad,inner),true);s.holes.push(h);
    return s;
  },[outer,inner]);
  return <mesh position={[0,y,0]} rotation={[-Math.PI/2,0,0]} receiveShadow>
    <shapeGeometry args={[shape]}/><meshStandardMaterial color={color} roughness={roughness}/>
  </mesh>;
}
function RoadMarkings(){
  const length=loopLength(campusRoad);
  return <>{Array.from({length:Math.floor(length/.84)},(_,i)=>{
    const p=sampleLoop(i*.84,campusRoad);
    return <mesh key={i} position={[p.x,.103,p.z]} rotation={[0,p.heading,0]}><boxGeometry args={[.035,.013,.38]}/><meshStandardMaterial color="#dfdfc8"/></mesh>;
  })}</>;
}
function FlowerBed({x,z,season}:{x:number;z:number;season:Season}){
  return <group position={[x,0,z]}>
    <RoundedBox args={[1.18,.17,.58]} radius={.08} smoothness={2} position={[0,.09,0]} receiveShadow><meshStandardMaterial color="#b4bca8"/></RoundedBox>
    <RoundedBox args={[1.04,.12,.45]} radius={.07} smoothness={2} position={[0,.18,0]}><meshStandardMaterial color={seasonColors[season]}/></RoundedBox>
    {Array.from({length:7},(_,i)=><mesh key={i} position={[-.42+i*.14,.24,Math.sin(i*2)*.11]}><sphereGeometry args={[.055,7,5]}/><meshStandardMaterial color={season==='winter'?'#d8c9ac':i%3===0?'#d59a86':i%3===1?'#e7cc88':'#c9dad4'}/></mesh>)}
  </group>;
}
function Bench({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <Block p={[0,.24,0]} s={[.78,.07,.26]} color="#a58059"/><Block p={[0,.40,-.12]} s={[.78,.16,.055]} color="#a58059"/>
    {[-.27,.27].map(a=><group key={a}><Block p={[a,.12,0]} s={[.055,.24,.24]} color="#50645f"/><Block p={[a,.33,-.12]} s={[.045,.27,.045]} color="#50645f"/></group>)}
  </group>;
}
function BoundaryFence(){
  const edge=offsetLoop(campusRoad,1.52),len=loopLength(edge);
  const points=Array.from({length:Math.floor(len/.58)},(_,i)=>sampleLoop(i*.58,edge));
  return <>{points.map((p,i)=>{
    // The entrance-facing front stays open to keep the people and traffic visible.
    if(p.z>3.65&&Math.abs(p.x)<7.35)return null;
    return <group key={i} position={[p.x,0,p.z]} rotation={[0,p.heading,0]}>
      <Block p={[0,.105,0]} s={[.13,.21,.59]} color="#b7bcb0"/>
      <Block p={[0,.30,0]} s={[.035,.30,.035]} color="#607a70"/>
      <Block p={[0,.40,0]} s={[.028,.035,.59]} color="#607a70"/>
    </group>;
  })}</>;
}
export default function CampusArchitecture({daylight,season}:{daylight:Daylight;season:Season}) {
  const lit=daylight==='night'||daylight==='evening';
  const wet=season==='monsoon';
  return <>
    <GroundSlab width={18.35} depth={12.7} y={-.415} height={.35} color="#899e92"/>
    <GroundSlab width={18} depth={12.35} y={-.07} height={.16} color={seasonColors[season]}/>
    <Ring outer={1.35} inner={-1.30} y={.081} color="#c6c8b9"/>
    <Ring outer={.94} inner={-.94} y={.09} color={wet?'#354b50':'#505c5e'} roughness={wet?.25:.83}/>
    <Ring outer={.98} inner={.94} y={.105} color="#e0ded0"/>
    <Ring outer={-.94} inner={-.98} y={.105} color="#e0ded0"/>
    <RoadMarkings/>
    <Block p={[0,.055,1.6]} s={[3.35,.12,3.2]} color="#bec6bb"/>
    <Block p={[0,.06,2.62]} s={[12.2,.11,.92]} color="#d4d5c9"/>
    {[-1.15,-.58,0,.58,1.15].map(x=><Block key={x} p={[x,.12,1.76]} s={[.025,.012,1.65]} color="#a5b0a6"/>)}
    {Array.from({length:7},(_,i)=><Block key={i} p={[-.9+i*.3,.112,4.22]} s={[.13,.012,1.55]} color="#e2e3d8"/>)}
    <BoundaryFence/>
    <Tower x={-4.6} z={-1.4} floors={10} width={3.15} daylight={daylight}/>
    <Tower x={-.25} z={-2.3} floors={13} width={3.75} daylight={daylight}/>
    <Tower x={4.3} z={-1.35} floors={11} width={3.2} daylight={daylight}/>
    {/* Landscape and arrival plaza */}
    {[-6.65,-5.6,-4.2,-2.9,2.5,3.5,5.7,6.7].map((x,i)=><Tree key={x} x={x} z={.85+(i%2)*.18} scale={.82+(i%3)*.13} season={season}/>)}
    {[-6.15,-3.1,3.1,6.15].map(x=><Lamp key={x} x={x} z={2.06} lit={lit||wet}/>)}
    {[-8.35,8.35].flatMap(x=>[-3.45,-.8,1.7].map(z=><Tree key={x+':'+z} x={x} z={z} scale={.9} season={season}/>))}
    {[-6.2,-3.25,3.25,6.2].map(x=><Tree key={'rear'+x} x={x} z={-5.72} scale={.94} season={season}/>)}
    {[-7.8,7.8].map(x=><Tree key={'front'+x} x={x} z={5.7} scale={.77} season={season}/>)}
    {[-5.15,-2.65,2.65,5.15].map(x=><FlowerBed key={x} x={x} z={1.72} season={season}/>)}
    {[-4.05,4.05].map(x=><Bench key={x} x={x} z={1.7}/>)}
    <Block p={[-1.35,.28,.65]} s={[.18,.56,.23]} color="#657d72"/>
    <Block p={[1.35,.28,.65]} s={[.18,.56,.23]} color="#657d72"/>
    <Block p={[0,1.7,.65]} s={[2.85,.17,.26]} color="#31574c"/>
    {[-1.35,1.35].map(x=><Block key={x} p={[x,1.05,.65]} s={[.15,1.8,.19]} color="#31574c"/>)}
    <Block p={[0,1.78,.8]} s={[1.55,.075,.025]} color={lit?'#e6ca91':'#e3e9d6'} glow={lit?.8:0}/>
    <RoundedBox position={[2.05,.48,.55]} args={[1.03,.95,.83]} radius={.05} smoothness={2}><meshStandardMaterial color="#d9ded2"/></RoundedBox>
    <Block p={[2.05,.67,1]} s={[.76,.33,.045]} color="#52787c"/>
    <Block p={[2.05,1,.55]} s={[1.2,.14,1]} color="#31574c"/>
    <Block p={[-1.1,.30,.81]} s={[.14,.6,.14]} color="#b9c2ac"/>
    <Block p={[-.29,.55,.81]} s={[1.7,.07,.08]} color="#e7b653"/>
    {wet && [-5.7,-3.1,-.4,3.1,6.1].map((x,i)=><mesh key={x} position={[x,.103,3.9+(i%2)*.55]} rotation={[-Math.PI/2,0,0]} scale={[1.5,.32,1]}><circleGeometry args={[.36,24]}/><meshStandardMaterial color="#8faab0" metalness={.35} roughness={.18} transparent opacity={.48} depthWrite={false}/></mesh>)}

  </>;
}
