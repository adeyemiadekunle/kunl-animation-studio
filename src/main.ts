import * as THREE from "three";
import { compileScene } from "./scene/runtime";
import { marketScene } from "./scene/example";
import "./style.css";

const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = '<header><div><small>KUNL ANIMATION STUDIO</small><h1>Scene preview</h1></div><span>PREVIS · 01</span></header><section class="viewport" aria-label="Three-dimensional scene preview"></section><section class="controls"><button type="button">Pause</button><input aria-label="Timeline position" type="range" min="0" step="0.01"><output></output></section><p class="note">Procedural market blockout · Fixed timeline · No model connection yet</p>';
const viewport = app.querySelector<HTMLElement>(".viewport")!;
const button = app.querySelector<HTMLButtonElement>("button")!;
const slider = app.querySelector<HTMLInputElement>("input")!;
const output = app.querySelector<HTMLOutputElement>("output")!;
const runtime = compileScene(marketScene);
slider.max = String(runtime.spec.duration);
slider.value = "0";
let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({antialias:true});
} catch (error) {
  viewport.textContent = "WebGL is unavailable in this browser.";
  button.disabled = true;
  slider.disabled = true;
  runtime.dispose();
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
viewport.append(renderer.domElement);
function resize() {
  const width = Math.max(1, viewport.clientWidth), height = Math.max(1, viewport.clientHeight);
  renderer.setSize(width, height);
  runtime.camera.aspect = width / height;
  runtime.camera.updateProjectionMatrix();
}
const observer = new ResizeObserver(resize);
observer.observe(viewport);
resize();
let time = 0, playing = true, previous: number | undefined;
button.addEventListener("click", () => {
  playing = !playing;
  if (playing && time >= runtime.spec.duration) time = 0;
  previous = undefined;
  button.textContent = playing ? "Pause" : "Play";
});
slider.addEventListener("input", () => {
  time = Number(slider.value);
  playing = false;
  previous = undefined;
  button.textContent = "Play";
});
renderer.setAnimationLoop((now) => {
  if (playing && previous !== undefined) time = Math.min(runtime.spec.duration, time + Math.min((now - previous)/1000, 0.1));
  previous = now;
  if (time >= runtime.spec.duration && playing) {playing = false; button.textContent = "Replay";}
  runtime.seek(time);
  slider.value = String(time);
  output.textContent = time.toFixed(2) + " / " + runtime.spec.duration.toFixed(2) + " s";
  renderer.render(runtime.scene, runtime.camera);
});
window.addEventListener("pagehide", (event) => {
  if (event.persisted) return;
  observer.disconnect();
  renderer.setAnimationLoop(null);
  runtime.dispose();
  renderer.dispose();
}, {once:true});
