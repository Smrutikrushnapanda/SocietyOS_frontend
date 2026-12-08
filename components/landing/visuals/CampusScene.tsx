'use client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, type Group, type OrthographicCamera } from 'three';
import CampusArchitecture from './CampusArchitecture';
import {CampusStreetLife,SkyBirds} from './CampusLife';
import {campusBounds,campusCamera,campusFraming} from './campusLayout';
import {lightPresets, type Daylight, type Season} from './campusAtmosphere';

type SceneProps = {angle: number; active: boolean; autoRotate: boolean; reducedMotion: boolean; onReady: () => void; onFailure: () => void; onAngle: (value: number) => void; daylight: Daylight; season: Season; activityPaused: boolean};
function Campus({angle, autoRotate, reducedMotion, onReady, onAngle, onFailure, daylight, season, activityPaused}: SceneProps) {
  const group = useRef<Group>(null);
  const announced = useRef(false);
  const frame = useRef(0);
  const offset = useRef(0);
  const previousAngle = useRef(angle);
  const gl = useThree(state => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFailure);
    return () => { canvas.removeEventListener("webglcontextlost", onFailure); cancelAnimationFrame(frame.current); announced.current = false; };
  }, [gl, onFailure]);
  useFrame(({camera,size},delta) => {
    const cam = camera as OrthographicCamera;
    cam.lookAt(0, campusBounds.targetY, 0);
    if (!group.current) return;
    if (previousAngle.current !== angle || !autoRotate) offset.current = 0;
    previousAngle.current = angle;
    if (autoRotate) offset.current += Math.min(delta, .05) * .35;
    const target = angle + offset.current;
    const mix = reducedMotion ? 1 : 1 - Math.exp(-Math.min(delta, .1) * 10);
    const difference = target - group.current.rotation.y;
    group.current.rotation.y = Math.abs(difference) < .001 ? target : group.current.rotation.y + difference * mix;
    const {zoom}=campusFraming(size.width,size.height,group.current.rotation.y);
    if(Math.abs(cam.zoom-zoom)>.0001){cam.zoom=zoom;cam.updateProjectionMatrix();}
    onAngle(group.current.rotation.y);
    if (!announced.current) {
      announced.current = true;
      frame.current = requestAnimationFrame(onReady);
    }
  });
  return <group ref={group}><CampusArchitecture daylight={daylight} season={season}/><CampusStreetLife paused={activityPaused||reducedMotion} daylight={daylight} season={season}/></group>;
}

function Rain({reducedMotion}:{reducedMotion:boolean}) {
  const geometry = useMemo(()=>{
    const g=new BufferGeometry();
    const data=new Float32Array(180*6);
    for(let i=0;i<180;i++){
      const x=Math.sin(i*12.9898)*8.8,y=((i*7.137)%11)+.5,z=Math.cos(i*78.233)*5;
      data.set([x,y,z,x+.055,y-.38,z],i*6);
    }
    g.setAttribute('position',new BufferAttribute(data,3));return g;
  },[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useFrame((_,delta)=>{
    if(reducedMotion)return;
    const attr=geometry.getAttribute('position') as BufferAttribute;
    const data=attr.array as Float32Array;
    for(let i=0;i<data.length;i+=6){
      const d=Math.min(delta,.05)*6.5;data[i+1]-=d;data[i+4]-=d;
      if(data[i+1]<.1){data[i+1]+=11;data[i+4]+=11;}
    }
    attr.needsUpdate=true;
  });
  return <lineSegments geometry={geometry} frustumCulled={false}><lineBasicMaterial color="#c8e4f3" transparent opacity={.56} depthWrite={false}/></lineSegments>;
}

export default function CampusScene(props: SceneProps) {
  const preset=lightPresets[props.daylight];
  const rainy=props.season==='monsoon',winter=props.season==='winter';
  return <Canvas orthographic camera={{position:[campusCamera.x,campusCamera.y,campusCamera.z],zoom:30,near:.1,far:80}} shadows frameloop={props.active ? 'always' : 'never'} dpr={[1,1.5]} gl={{antialias:true,alpha:true,powerPreference:'low-power'}} fallback={null}>
    <fog attach="fog" args={[preset.fog,winter?23:rainy?26:38,winter?60:rainy?65:80]}/>
    <hemisphereLight args={[preset.hemi,preset.ground,preset.ambient]}/>
    <ambientLight intensity={props.daylight==='night'?.24:.44}/>
    <directionalLight position={preset.position} intensity={preset.sun*(rainy?.53:winter?.83:1)} color={preset.sunColor} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={13} shadow-camera-bottom={-10} shadow-bias={-.0006}/>
    <directionalLight position={[4,6,12]} intensity={props.daylight==='night'?.42:.52} color="#d5e5f4"/>
    <Suspense fallback={null}><Campus {...props}/></Suspense>
    <SkyBirds paused={props.activityPaused||props.reducedMotion} daylight={props.daylight} season={props.season}/>
    {rainy && <Rain reducedMotion={props.reducedMotion||props.activityPaused}/>}
  </Canvas>;
}
