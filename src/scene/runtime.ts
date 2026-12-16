import * as THREE from "three";
import { parseScene, type PositionTrack, type Vec3 } from "./schema";

export function sampleTrack(track: PositionTrack, time: number): Vec3 {
  const first = track[0], last = track[track.length - 1];
  if (time <= first.time) return [...first.position];
  if (time >= last.time) return [...last.position];
  const i = track.findIndex(frame => frame.time >= time);
  const a = track[i-1], b = track[i];
  const t = (time-a.time)/(b.time-a.time);
  return [0,1,2].map(k => a.position[k]+(b.position[k]-a.position[k])*t) as Vec3;
}

export function compileScene(input: unknown) {
  const spec = parseScene(input);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(spec.background);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x57534e, 2));
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(8, 18, 10);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(spec.camera.fov, 16/9, 0.05, 30000);
  const objects = new Map<string, THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>>();
  for (const item of spec.objects) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...item.size), new THREE.MeshStandardMaterial({color: item.color}));
    mesh.name = item.id;
    mesh.position.set(...item.position);
    mesh.rotation.y = item.rotationY;
    objects.set(item.id, mesh);
    scene.add(mesh);
  }
  let disposed = false;
  function seek(seconds: number) {
    if (disposed) throw new Error("Scene is disposed");
    if (!Number.isFinite(seconds)) throw new Error("Time must be finite");
    const time = Math.max(0, Math.min(spec.duration, seconds));
    for (const item of spec.objects) {
      if (item.motion) objects.get(item.id)!.position.set(...sampleTrack(item.motion, time));
    }
    camera.position.set(...sampleTrack(spec.camera.position, time));
    camera.lookAt(...sampleTrack(spec.camera.target, time));
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const mesh of objects.values()) { mesh.geometry.dispose(); mesh.material.dispose(); }
    objects.clear();
    scene.clear();
  }
  seek(0);
  return {spec, scene, camera, objects, seek, dispose};
}
