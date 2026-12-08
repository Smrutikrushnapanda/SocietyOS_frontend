'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { gsap } from 'gsap';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type GateStatus = 'waiting' | 'allowed' | 'denied';

const ENTRY_LANE = 1.85;
const SCAN_STOP = 4.9;
const EXIT_END = 11.7;

interface GateSceneProps {
  visitorId: string;
  carColor: string;
  plate: string;
  status: GateStatus;
  children: ReactNode;
}

function buildScene(host: HTMLDivElement) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfe7e9');
  scene.fog = new THREE.Fog('#cfe7e9', 29, 65);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;';
  host.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 90);
  const hemi = new THREE.HemisphereLight('#f4fcff', '#8caa89', 2.1);
  const sun = new THREE.DirectionalLight('#fff1d3', 3.1);
  sun.position.set(-9, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 17, bottom: -17, near: 0.5, far: 45 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.035;
  scene.add(hemi, sun);

  const material = (color: string, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const palette = {
    grass: material('#78a77c'), lawn: material('#98c38e'), concrete: material('#dfe7e3'),
    asphalt: material('#424d57'), paving: material('#c3ceca'), cream: material('#e9e7df'),
    charcoal: material('#263b42'), emerald: material('#165d4c'), ink: material('#172932'),
    glass: material('#517f8c', 0.2, 0.25), white: material('#faf8ef'), trim: material('#a7b6b1'),
    red: material('#da453e'), yellow: material('#e9b54a'), rubber: material('#252d30'),
    alloy: material('#9aa9ab', 0.3, 0.55), bark: material('#6f5944'),
    leaves: material('#39764e'), leavesLight: material('#6ba76c')
  };
  const box = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, cast = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  };
  const cylinder = (parent: THREE.Object3D, rt: number, rb: number, h: number, x: number, y: number, z: number, mat: THREE.Material, segments = 12) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segments), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const round = (parent: THREE.Object3D, radius: number, x: number, y: number, z: number, mat: THREE.Material, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const label = (parent: THREE.Object3D, width: number, height: number, x: number, y: number, z: number, value: string, background = '#174b40', foreground = '#ffffff') => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const draw = (text: string) => {
      if (!ctx) return;
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = foreground;
      ctx.font = 'bold 57px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 66, 482);
      texture.needsUpdate = true;
    };
    const mat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    draw(value);
    return { mesh, draw };
  };

  // Street, curbs and landscaped grounds.
  box(scene, 64, 0.5, 74, 0, -0.31, -8, palette.grass);
  box(scene, 7.9, 0.16, 38, 0, -0.04, -6, palette.asphalt);
  for (const x of [-4.3, 4.3]) {
    box(scene, 0.76, 0.2, 36, x, 0.03, -6, palette.concrete);
    box(scene, 0.1, 0.24, 36, x + (x < 0 ? 0.36 : -0.36), 0.03, -6, palette.white);
  }
  for (let z = -22; z <= 12; z += 2.2) box(scene, 0.09, 0.015, 1.2, 0, 0.05, z, palette.white);
  for (let i = 0; i < 6; i++) box(scene, 0.38, 0.02, 0.9, -3.0 + i * 1.19, 0.06, 0.1, palette.white);
  box(scene, 3.0, 0.025, 0.10, 1.97, 0.06, 1.25, palette.white);
  const directionArrow = new THREE.Shape();
  directionArrow.moveTo(-0.11, -0.48); directionArrow.lineTo(0.11, -0.48);
  directionArrow.lineTo(0.11, 0.14); directionArrow.lineTo(0.36, 0.14);
  directionArrow.lineTo(0, 0.55); directionArrow.lineTo(-0.36, 0.14);
  directionArrow.lineTo(-0.11, 0.14); directionArrow.closePath();
  for (const [x, rotation] of [[1.85, 0], [-1.85, Math.PI]]) {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(directionArrow), palette.white);
    mesh.rotation.set(-Math.PI / 2, 0, rotation);
    mesh.position.set(x, 0.055, 7.8);
    scene.add(mesh);
  }
  const tree = (x: number, z: number, scale = 1) => {
    const trunk = cylinder(scene, 0.095 * scale, 0.15 * scale, 1.45 * scale, x, 0.72 * scale, z, palette.bark);
    trunk.castShadow = true;
    round(scene, 0.85 * scale, x, 1.65 * scale, z, palette.leaves, 1, 1.15, 0.9);
    round(scene, 0.67 * scale, x - 0.45 * scale, 1.8 * scale, z, palette.leavesLight);
    round(scene, 0.65 * scale, x + 0.44 * scale, 1.9 * scale, z - 0.18, palette.leaves);
    round(scene, 0.57 * scale, x, 2.28 * scale, z, palette.leavesLight);
  };
  [[-6.3, 5.5, 1], [6, 6.7, .85], [-9, -3, 1], [7.2, -2.7, .95], [-5.5, -5.5, .75], [5.5, -6.6, .8], [9.5, -9, 1]].forEach(([x, z, scale]) => tree(x, z, scale));
  for (const side of [-1, 1]) {
    box(scene, 6.4, 0.14, 1.6, side * 7.2, 0.01, 1.1, palette.lawn);
    box(scene, 6.1, 0.58, 0.36, side * 7.3, 0.43, -0.95, palette.cream, true);
    for (let i = 0; i < 7; i++) {
      const x = side * (4.65 + i * 0.84);
      box(scene, 0.12, 1.0, 0.17, x, 1.08, -0.95, palette.charcoal);
    }
    box(scene, 6.0, 0.1, 0.23, side * 7.3, 1.58, -0.95, palette.charcoal);
    for (let i = 0; i < 5; i++) round(scene, 0.34, side * (5.0 + i * 1.0), 0.32, 1.14, palette.leaves, 1.2, .8, 1);
  }

  // Detailed mid-rise residences with recessed windows, balcony ledges and rooftop service blocks.
  function tower(x: number, z: number, floors: number, name: string) {
    const w = 3.9, d = 3.35, h = floors * 0.88 + 0.7;
    box(scene, w + 0.45, 0.24, d + 0.5, x, .13, z, palette.paving, true);
    box(scene, w, h, d, x, h / 2 + .23, z, palette.cream, true);
    box(scene, .45, h, d + .10, x - w / 2 + .28, h / 2 + .23, z, palette.emerald, true);
    box(scene, w + .16, .18, d + .16, x, h + .31, z, palette.charcoal, true);
    box(scene, 1.15, .55, 1.3, x, h + .62, z - .26, palette.cream, true);
    for (let f = 0; f < floors; f++) {
      const y = .83 + f * .88;
      for (let col = 0; col < 3; col++) {
        const px = x - .88 + col * .91;
        box(scene, .59, .56, .04, px, y, z + d / 2 + .025, palette.glass);
        box(scene, .03, .56, .045, px, y, z + d / 2 + .05, palette.trim);
        box(scene, .77, .075, .33, px, y - .34, z + d / 2 + .12, palette.white);
        box(scene, .72, .19, .055, px, y - .20, z + d / 2 + .28, palette.trim);
      }
      for (const side of [-1, 1]) {
        for (let col = 0; col < 2; col++) box(scene, .045, .56, .66, x + side * (w / 2 + .015), y, z - .71 + col * 1.16, palette.glass);
      }
      box(scene, w + .05, .075, d + .06, x, .35 + f * .88, z, palette.white);
    }
    label(scene, 1.7, .4, x, .40, z + d / 2 + .06, name);
  }
  tower(-6.7, -10.2, 7, 'TOWER A');
  tower(6.5, -10.9, 8, 'TOWER B');
  tower(-10.7, -16.2, 9, 'RESIDENCES');
  tower(10.5, -17.4, 10, 'TOWER C');

  // Gate pavilion with stone pillars, timber-look fascia and a clear entrance.
  for (const x of [-4.25, 4.25]) {
    box(scene, .78, 3.52, .89, x, 1.76, -1.32, palette.cream, true);
    box(scene, .86, .35, .97, x, .23, -1.32, palette.charcoal, true);
    box(scene, .87, .16, .98, x, 3.5, -1.32, palette.emerald, true);
    box(scene, .12, 2.5, .035, x, 1.82, -.85, palette.emerald);
  }
  box(scene, 9.3, .42, 1.3, 0, 3.77, -1.32, palette.emerald, true);
  box(scene, 9.55, .13, 1.47, 0, 4.04, -1.32, palette.cream, true);
  label(scene, 4.7, .34, 0, 3.77, -.66, 'SOCIETYOS  |  GATE 01');
  label(scene, 1.32, .31, 1.96, 3.22, -1.0, 'ENTRY');
  label(scene, 1.32, .31, -1.96, 3.22, -1.0, 'EXIT');

  // Guard booth and mobile scanning officer, safely outside the vehicle lane.
  const boothX = -5.75, boothZ = 2.15;
  box(scene, 2.15, .2, 2.18, boothX, .13, boothZ, palette.paving, true);
  box(scene, 1.84, 2.42, 1.86, boothX, 1.29, boothZ, palette.cream, true);
  box(scene, 1.55, 1.01, .035, boothX, 1.64, boothZ + .95, palette.glass);
  box(scene, .04, 1.01, 1.48, boothX + .94, 1.64, boothZ, palette.glass);
  box(scene, .055, 1.06, .055, boothX, 1.64, boothZ + .985, palette.charcoal);
  box(scene, 1.62, .07, .1, boothX, 1.64, boothZ + .985, palette.charcoal);
  box(scene, 2.10, .25, 2.12, boothX, 2.61, boothZ, palette.emerald, true);
  box(scene, 2.25, .08, 2.28, boothX, 2.78, boothZ, palette.cream, true);
  label(scene, 1.53, .33, boothX, 2.38, boothZ + .95, 'SECURITY');
  const skin = material('#b77e56'), uniform = material('#457078'), trousers = material('#253942');
  const guard = new THREE.Group();
  guard.position.set(4.63, .11, SCAN_STOP - 1.58);
  guard.rotation.y = -Math.PI / 2 - .13;
  guard.scale.setScalar(1.14);
  scene.add(guard);
  for (const x of [-.105, .105]) {
    box(guard, .14, .56, .16, x, .34, 0, trousers, true);
    box(guard, .17, .10, .27, x, .10, .045, palette.ink, true);
  }
  box(guard, .40, .55, .25, 0, .87, 0, uniform, true);
  box(guard, .40, .075, .25, 0, .62, 0, palette.ink);
  box(guard, .13, .34, .15, -.25, .90, 0, uniform, true);
  round(guard, .075, -.25, .68, .01, skin);
  const scanningArm = new THREE.Group();
  scanningArm.position.set(.25, 1.09, .025);
  guard.add(scanningArm);
  box(scanningArm, .14, .24, .16, 0, -.10, 0, uniform, true);
  box(scanningArm, .115, .22, .13, 0, -.28, 0, skin, true);
  round(scanningArm, .078, 0, -.42, .015, skin);
  const phone = new THREE.Group();
  phone.position.set(0, -.46, .035);
  phone.rotation.x = 1.92;
  scanningArm.add(phone);
  box(phone, .17, .30, .055, 0, 0, 0, palette.ink, true);
  const phoneCanvas = document.createElement('canvas');
  phoneCanvas.width = 144;
  phoneCanvas.height = 256;
  const phoneCtx = phoneCanvas.getContext('2d');
  const phoneTexture = new THREE.CanvasTexture(phoneCanvas);
  phoneTexture.colorSpace = THREE.SRGBColorSpace;
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(.147, .255), new THREE.MeshBasicMaterial({ map: phoneTexture }));
  phoneScreen.position.z = -.031;
  phoneScreen.rotation.y = Math.PI;
  phone.add(phoneScreen);
  const drawPhoneScreen = (value: GateStatus, plate: string) => {
    if (!phoneCtx) return;
    const ctx = phoneCtx;
    const accent = value === 'denied' ? '#ff7777' : '#5eeab3';
    ctx.fillStyle = '#0d2826'; ctx.fillRect(0, 0, 144, 256);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center';
    ctx.fillText('SOCIETYOS', 72, 25);
    ctx.fillStyle = '#9dbab5'; ctx.font = '12px Arial'; ctx.fillText('GUARD CAMERA', 72, 43);
    ctx.fillStyle = '#173f3b'; ctx.fillRect(9, 58, 126, 112);
    ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.strokeRect(17, 76, 110, 69);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(22, 96, 100, 28);
    ctx.fillStyle = '#142823'; ctx.font = 'bold 12px Arial'; ctx.fillText(plate, 72, 114, 94);
    ctx.strokeStyle = accent; ctx.beginPath(); ctx.moveTo(19, 130); ctx.lineTo(125, 130); ctx.stroke();
    ctx.fillStyle = accent; ctx.font = 'bold 14px Arial';
    ctx.fillText(value === 'waiting' ? 'SCANNING' : value === 'allowed' ? 'APPROVED' : 'DECLINED', 72, 195);
    ctx.fillStyle = '#b3cbc5'; ctx.font = '11px Arial';
    ctx.fillText(value === 'waiting' ? 'ALIGN PLATE' : value === 'allowed' ? 'OPEN GATE' : 'EXIT LANE', 72, 216);
    phoneTexture.needsUpdate = true;
  };
  const phoneLens = round(phone, .024, .048, .105, .032, palette.glass, 1, 1, .5);
  const captureLight = new THREE.MeshStandardMaterial({ color: '#6ee7b7', emissive: '#2cedac', emissiveIntensity: 2 });
  round(phone, .014, -.022, .105, .034, captureLight);
  scanningArm.rotation.x = -.15;
  round(guard, .17, 0, 1.30, 0, skin, .83, 1, .85);
  cylinder(guard, .155, .17, .11, 0, 1.45, 0, palette.ink);
  box(guard, .30, .035, .2, 0, 1.41, .12, palette.ink);
  box(guard, .105, .075, .02, .10, 1.02, .135, palette.yellow);

  // Ground-mounted barrier motor, rotating mechanical arm and traffic signal.
  box(scene, .91, .15, 1.24, 0.22, .11, .57, palette.concrete, true);
  box(scene, .53, .95, .56, 0.22, .66, .57, palette.charcoal, true);
  box(scene, .56, .23, .59, 0.22, 1.16, .57, palette.yellow, true);
  const pivot = new THREE.Group();
  pivot.position.set(.38, 1.19, .57);
  scene.add(pivot);
  const collar = cylinder(pivot, .16, .16, .18, 0, 0, 0, palette.alloy);
  collar.rotation.x = Math.PI / 2;
  const length = 3.43;
  box(pivot, length, .135, .13, length / 2, 0, 0, palette.white, true);
  for (let x = .22; x < length - .07; x += .56) box(pivot, .29, .144, .14, x, 0, 0, palette.red);
  box(pivot, .10, .18, .16, length - .04, 0, 0, palette.red);
  box(scene, .19, 1.0, .19, 3.82, .54, .57, palette.charcoal, true);
  box(scene, .30, .12, .28, 3.82, 1.05, .57, palette.yellow);
  const signal = new THREE.MeshStandardMaterial({ color: '#f4b63e', emissive: '#f4b63e', emissiveIntensity: 1.3 });
  cylinder(scene, .055, .065, 2.1, 3.55, 1.08, -0.15, palette.charcoal);
  box(scene, .32, .47, .25, 3.55, 2.05, -0.15, palette.ink, true);
  round(scene, .10, 3.55, 2.06, -0.015, signal, 1, 1, .5);

  // ANPR pole and lens face the approaching vehicle.
  cylinder(scene, .065, .085, 2.68, .23, 1.43, -.38, palette.charcoal);
  box(scene, .53, .14, .22, .42, 2.68, -.38, palette.charcoal);
  box(scene, .37, .24, .42, .67, 2.68, -.30, palette.white, true);
  box(scene, .30, .17, .04, .67, 2.68, -.075, palette.ink);
  round(scene, .078, .67, 2.68, -.04, palette.glass);
  const scanMat = new THREE.MeshBasicMaterial({ color: '#2cf9a4', transparent: true, opacity: .45, depthWrite: false, side: THREE.DoubleSide });
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .055), scanMat);
  scan.rotation.x = -Math.PI / 2;
  scan.position.set(ENTRY_LANE, .078, SCAN_STOP - 1.76);
  scene.add(scan);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#21db9a', transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide });
  const beamGeometry = new THREE.BufferGeometry();
  beamGeometry.setAttribute('position', new THREE.Float32BufferAttribute([.67, 2.65, -.02, .76, .08, SCAN_STOP - 1.76, 2.95, .08, SCAN_STOP - 1.76], 3));
  const beam = new THREE.Mesh(beamGeometry, beamMat);
  scene.add(beam);

  // A moving handheld camera cone and plate focus frame (purely a landing-page demo).
  const handheldBeamGeometry = new THREE.BufferGeometry();
  handheldBeamGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const handheldBeamMat = new THREE.MeshBasicMaterial({ color: '#30f5ac', side: THREE.DoubleSide, transparent: true, opacity: .18, depthWrite: false });
  const handheldBeam = new THREE.Mesh(handheldBeamGeometry, handheldBeamMat);
  handheldBeam.frustumCulled = false;
  handheldBeam.visible = false;
  scene.add(handheldBeam);

  // The U-turn joins the two lanes ahead of the closed barrier.
  const turnPoints = Array.from({ length: 49 }, (_, i) => {
    const angle = i / 48 * Math.PI;
    return new THREE.Vector3(ENTRY_LANE * Math.cos(angle), .073, SCAN_STOP - ENTRY_LANE * Math.sin(angle));
  });
  turnPoints.push(new THREE.Vector3(-ENTRY_LANE, .073, EXIT_END));
  const turnGuide = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(turnPoints),
    new THREE.LineDashedMaterial({ color: '#ffc174', dashSize: .26, gapSize: .16, transparent: true, opacity: .85 }),
  );
  turnGuide.computeLineDistances();
  turnGuide.visible = false;
  scene.add(turnGuide);

  // Street fixtures for a finished architectural scene.
  for (const [x, z] of [[4.85, 5.4], [-4.85, -5], [4.85, -7.8]]) {
    cylinder(scene, .045, .085, 3.8, x, 1.9, z, palette.charcoal);
    box(scene, .74, .055, .07, x + (x > 0 ? -.28 : .28), 3.75, z, palette.charcoal);
    box(scene, .42, .09, .24, x + (x > 0 ? -.6 : .6), 3.69, z, palette.white);
  }

  // Rounded body profile, glazed cabin, four wheels and detailed fascia.
  const car = new THREE.Group();
  car.position.set(1.85, .05, 7.75);
  scene.add(car);
  const bodyMaterial = material('#0284c7', .24, .35);
  const windowMaterial = material('#233f54', .18, .25);
  const profile = (points: number[][], width: number, mat: THREE.Material, bevel: number) => {
    const shape = new THREE.Shape();
    points.forEach(([z, y], i) => i ? shape.lineTo(z, y) : shape.moveTo(z, y));
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: bevel, bevelThickness: bevel, curveSegments: 2 });
    geom.translate(0, 0, -width / 2);
    geom.rotateY(-Math.PI / 2);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.add(mesh);
    return mesh;
  };
  profile([[-1.66,.29],[-1.64,.62],[-1.18,.77],[.88,.78],[1.50,.65],[1.62,.32],[1.40,.20],[-1.42,.20]], 1.52, bodyMaterial, .065);
  profile([[-.99,.73],[-.43,1.25],[.57,1.24],[1.03,.74]], 1.32, windowMaterial, .04);
  box(car, 1.30, .09, .99, 0, 1.30, .08, bodyMaterial, true);
  for (const x of [-.71, .71]) {
    box(car, .06, .50, .075, x, 1.01, .19, bodyMaterial).rotation.x = .02;
    box(car, .10, .045, 1.77, x, .78, .03, bodyMaterial);
    box(car, .09, .05, .23, x, .65, .52, palette.alloy);
    box(car, .19, .12, .24, x * 1.19, .92, -.61, bodyMaterial, true);
  }
  for (const x of [-.77, .77]) {
    for (const z of [-1.06, 1.02]) {
      const wheel = cylinder(car, .34, .34, .23, x, .34, z, palette.rubber, 24);
      wheel.rotation.z = Math.PI / 2;
      const hub = cylinder(car, .22, .22, .04, x + Math.sign(x) * .126, .34, z, palette.alloy, 18);
      hub.rotation.z = Math.PI / 2;
      const cap = cylinder(car, .07, .07, .05, x + Math.sign(x) * .15, .34, z, palette.ink);
      cap.rotation.z = Math.PI / 2;
    }
  }
  box(car, 1.34, .16, .10, 0, .32, -1.69, palette.charcoal);
  box(car, .62, .13, .07, 0, .53, -1.72, palette.ink);
  box(car, 1.33, .12, .12, 0, .31, 1.65, palette.charcoal);
  const lamp = new THREE.MeshStandardMaterial({ color: '#fff5ce', emissive: '#ffebad', emissiveIntensity: .75 });
  for (const x of [-.55, .55]) {
    box(car, .35, .15, .08, x, .65, -1.66, lamp);
    box(car, .35, .13, .09, x, .60, 1.60, palette.red);
  }
  const frontPlate = label(car, .54, .16, 0, .36, -1.758, '', '#f7f8ed', '#182c34');
  frontPlate.mesh.rotation.y = Math.PI;
  const rearPlate = label(car, .54, .16, 0, .49, 1.72, '', '#f7f8ed', '#182c34');

  const plateFocus = new THREE.Group();
  car.add(plateFocus);
  plateFocus.position.set(0, .36, -1.79);
  const focusMat = new THREE.MeshBasicMaterial({ color: '#4bffb9', transparent: true, opacity: .95, depthWrite: false });
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      box(plateFocus, .13, .019, .018, x * .29, y * .12, 0, focusMat);
      box(plateFocus, .019, .075, .018, x * .35, y * .092, 0, focusMat);
    }
  }
  plateFocus.visible = false;
  const lensWorld = new THREE.Vector3();
  const plateLeft = new THREE.Vector3();
  const plateRight = new THREE.Vector3();
  const updateHandheldBeam = () => {
    if (!handheldBeam.visible) return;
    phoneLens.getWorldPosition(lensWorld);
    car.localToWorld(plateLeft.set(-.35, .49, -1.80));
    car.localToWorld(plateRight.set(.35, .23, -1.80));
    const position = handheldBeamGeometry.getAttribute('position') as THREE.BufferAttribute;
    position.setXYZ(0, lensWorld.x, lensWorld.y, lensWorld.z);
    position.setXYZ(1, plateLeft.x, plateLeft.y, plateLeft.z);
    position.setXYZ(2, plateRight.x, plateRight.y, plateRight.z);
    position.needsUpdate = true;
  };

  // Combine fixed architecture by material to keep draw calls low on mobile.
  scene.updateMatrixWorld(true);
  const batches = new Map<string, THREE.Mesh[]>();
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
    if (object === scan || object === beam || object === handheldBeam) return;
    for (let ancestor: THREE.Object3D | null = object; ancestor; ancestor = ancestor.parent) {
      if (ancestor === car || ancestor === pivot || ancestor === guard) return;
    }
    const key = object.material.uuid + ':' + object.castShadow + ':' + object.receiveShadow;
    const batch = batches.get(key) || [];
    batch.push(object);
    batches.set(key, batch);
  });
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const copies = meshes.map((mesh) => mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
    const merged = mergeGeometries(copies);
    copies.forEach((geometry) => geometry.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, meshes[0].material);
    mesh.castShadow = meshes[0].castShadow;
    mesh.receiveShadow = meshes[0].receiveShadow;
    meshes.forEach((original) => { original.removeFromParent(); original.geometry.dispose(); });
    scene.add(mesh);
  }

  let visible = true;
  let frame = 0;
  let disposed = false;
  const drawFrame = () => {
    if (disposed || frame || !visible || document.hidden) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!disposed && visible && !document.hidden) {
        phone.rotation.x = .44 - scanningArm.rotation.x;
        updateHandheldBeam();
        renderer.render(scene, camera);
      }
    });
  };
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    // Wider field on portrait screens prevents the gate pillars from being cut off.
    camera.fov = camera.aspect < 1.2 ? 52 : 43;
    camera.position.set(10.7, 8.0, 16.7);
    camera.lookAt(0, 1.9, -2.2);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    drawFrame();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) drawFrame(); }, { rootMargin: '100px' });
  visibility.observe(host);
  document.addEventListener('visibilitychange', drawFrame);
  resize();

  let timeline: gsap.core.Timeline | undefined;
  let pulse: gsap.core.Tween | undefined;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const setSignal = (color: string) => { signal.color.set(color); signal.emissive.set(color); };
  let lastVisitor = '';
  function update(visitorId: string, color: string, plate: string, status: GateStatus) {
    timeline?.kill();
    pulse?.kill();
    bodyMaterial.color.set(color);
    if (lastVisitor !== visitorId) {
      lastVisitor = visitorId;
      frontPlate.draw(plate);
      rearPlate.draw(plate);
    }
    const showScan = (active: boolean) => {
      scan.visible = beam.visible = handheldBeam.visible = plateFocus.visible = active;
      drawFrame();
    };
    const phoneResult = (value: GateStatus) => {
      drawPhoneScreen(value, plate);
      const color = value === 'denied' ? '#f05252' : '#2ce7a2';
      captureLight.color.set(color);
      captureLight.emissive.set(color);
    };
    showScan(false);
    turnGuide.visible = false;
    timeline = gsap.timeline({ onUpdate: drawFrame, onComplete: drawFrame });
    if (status === 'waiting') {
      setSignal('#f4b63e');
      phoneResult('waiting');
      pivot.rotation.z = 0;
      car.position.set(ENTRY_LANE, .05, reducedMotion ? SCAN_STOP : 7.75);
      car.rotation.y = 0;
      scanningArm.rotation.x = reducedMotion ? -1.48 : -.15;
      scanMat.opacity = .7;
      if (reducedMotion) {
        showScan(true);
      } else {
        timeline.to(car.position, { z: SCAN_STOP, duration: 1.2, ease: 'power2.out' })
          .to(scanningArm.rotation, { x: -1.48, duration: .45, ease: 'power2.inOut' }, '-=.2')
          .call(() => {
            showScan(true);
            pulse = gsap.to(scanMat, { opacity: .15, duration: .65, yoyo: true, repeat: -1, ease: 'sine.inOut', onUpdate: () => {
              handheldBeamMat.opacity = .055 + scanMat.opacity * .34;
              focusMat.opacity = .45 + scanMat.opacity * .7;
              drawFrame();
            } });
          });
      }
    } else {
      const allowed = status === 'allowed';
      setSignal(allowed ? '#2ce7a2' : '#f05252');
      phoneResult(status);
      if (!allowed) pivot.rotation.z = 0;
      if (reducedMotion) {
        scanningArm.rotation.x = -.15;
        car.position.set(allowed ? ENTRY_LANE : -ENTRY_LANE, .05, allowed ? -6.6 : EXIT_END);
        car.rotation.y = allowed ? 0 : Math.PI;
        turnGuide.visible = !allowed;
        pivot.rotation.z = allowed ? Math.PI / 2 : 0;
      } else {
        // Finish an interrupted approach before moving through or turning away.
        timeline.to(car.position, { z: SCAN_STOP, duration: .35, ease: 'power2.out' })
          .to(scanningArm.rotation, { x: -1.48, duration: .28, ease: 'power2.out' }, '<')
          .to(scanningArm.rotation, { x: -.15, duration: .35, ease: 'power2.inOut' }, '+=.20');
        if (allowed) {
          timeline.to(pivot.rotation, { z: Math.PI / 2, duration: .72, ease: 'power2.inOut' }, '-=.15')
            .to(car.position, { z: -8.3, duration: 1.65, ease: 'power1.inOut' })
            .to(pivot.rotation, { z: 0, duration: .55, ease: 'power2.inOut' });
        } else {
          // Forward-only semicircle: tangent heading changes with the path.
          // The turn is entirely outside the closed gate, then drives out on the exit lane.
          const turn = { angle: 0 };
          timeline.call(() => { turnGuide.visible = true; drawFrame(); })
            .to(turn, { angle: Math.PI, duration: 1.55, ease: 'sine.inOut', onUpdate: () => {
              car.position.x = ENTRY_LANE * Math.cos(turn.angle);
              car.position.z = SCAN_STOP - ENTRY_LANE * Math.sin(turn.angle);
              car.rotation.y = turn.angle;
              drawFrame();
            } })
            .to(car.position, { z: EXIT_END, duration: 1.05, ease: 'power1.inOut' });
        }
      }
    }
    drawFrame();
  }

  return {
    renderer,
    update,
    dispose() {
      disposed = true;
      timeline?.kill();
      pulse?.kill();
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', drawFrame);
      const materials = new Set<THREE.Material>();
      const geometries = new Set<THREE.BufferGeometry>();
      const textures = new Set<THREE.Texture>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          geometries.add(object.geometry);
          (Array.isArray(object.material) ? object.material : [object.material]).forEach((m) => {
            materials.add(m);
            const map = (m as THREE.MeshBasicMaterial).map;
            if (map) textures.add(map);
          });
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

export default function GateScene3D({ visitorId, carColor, plate, status, children }: GateSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ReturnType<typeof buildScene> | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let engine: ReturnType<typeof buildScene> | undefined;
    let alive = true;
    const lost = () => { if (alive) setFallback(true); };
    try {
      engine = buildScene(host);
      engine.renderer.domElement.addEventListener('webglcontextlost', lost);
      engineRef.current = engine;
    } catch {
      queueMicrotask(lost);
    }
    return () => {
      alive = false;
      engine?.renderer.domElement.removeEventListener('webglcontextlost', lost);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.update(visitorId, carColor, plate, status);
  }, [visitorId, carColor, plate, status]);

  return (
    <div style={{ position: 'relative', width: '100%', aspectRatio: '15 / 11', minHeight: 270, overflow: 'hidden', background: '#cfe7e9' }}>
      <div ref={hostRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, display: fallback ? 'none' : 'block' }} />
      {fallback ? children : (
        <div style={{ position: 'absolute', left: 12, bottom: 12, background: 'rgba(16, 36, 39, .88)', color: '#fff', border: '1px solid rgba(255,255,255,.25)', borderRadius: 10, padding: '7px 10px', fontSize: 10, fontWeight: 650, letterSpacing: '.06em', pointerEvents: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg width="19" height="25" viewBox="0 0 19 25" fill="none" aria-hidden="true">
            <rect x="1" y="1" width="17" height="23" rx="4" stroke="currentColor" strokeOpacity=".65" />
            <path d="M5 8V5H8M11 5H14V8M14 15V18H11M8 18H5V15" stroke={status === 'denied' ? '#fca5a5' : '#6ee7b7'} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M5 11.5H14" stroke={status === 'denied' ? '#fca5a5' : '#6ee7b7'} strokeWidth="1.5" />
            <circle cx="9.5" cy="21" r="1" fill="currentColor" />
          </svg>
          <div>
            <div style={{ color: status === 'denied' ? '#fca5a5' : '#6ee7b7', fontSize: 9 }}>
              {status === 'waiting' ? 'GUARD APP · PLATE SCAN' : status === 'allowed' ? 'GUARD APP · ENTRY APPROVED' : 'GUARD APP · U-TURN TO EXIT'}
            </div>
            <strong style={{ fontSize: 12, letterSpacing: '.035em' }}>{plate}</strong>
          </div>
        </div>
      )}
    </div>
  );
}
