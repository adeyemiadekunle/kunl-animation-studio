import * as THREE from "three";
import { compileScene } from "./scene/runtime";
import { marketScene } from "./scene/example";
import "./style.css";

const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = '<header><div><small>KUNL ANIMATION STUDIO</small><h1>Scene preview</h1></div><span>PREVIS · 01</span></header><section class="viewport" aria-label="Three-dimensional scene preview"></section><section class="controls"><button type="button">Pause</button><input aria-label="Timeline position" type="range" min="0" step="0.01"><output></output></section><p class="note">Local model generation · Validated scene data</p>';
app.insertAdjacentHTML("beforeend", '<form class="director"><label for="instruction">Direct the scene</label><textarea id="instruction" required maxlength="20000" placeholder="Add more market stalls, then make the camera follow the bus."></textarea><div class="actions"><button type="submit">Generate revision</button><button type="button" id="cancel" disabled>Cancel</button></div><p role="status" class="generation-status"></p></form>');
const viewport = app.querySelector<HTMLElement>(".viewport")!;
const button = app.querySelector<HTMLButtonElement>("button")!;
const slider = app.querySelector<HTMLInputElement>("input")!;
const output = app.querySelector<HTMLOutputElement>("output")!;
let runtime = compileScene(marketScene);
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
const form=app.querySelector<HTMLFormElement>(".director")!;
const instruction=app.querySelector<HTMLTextAreaElement>("#instruction")!;
const submit=form.querySelector<HTMLButtonElement>('[type="submit"]')!;
const cancel=app.querySelector<HTMLButtonElement>("#cancel")!;
const status=app.querySelector<HTMLElement>(".generation-status")!;
let active:AbortController|undefined;
cancel.addEventListener("click",()=>active?.abort());
form.addEventListener("submit",async(event)=>{
  event.preventDefault();
  if(active || !instruction.value.trim()) return;
  const controller=new AbortController(); active=controller;
  submit.disabled=true; cancel.disabled=false;
  status.textContent="Requesting a scene revision…";
  try {
    const response=await fetch("/api/scene",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({instruction:instruction.value,existingScene:runtime.spec}),signal:controller.signal});
    const result=await response.json();
    if(!response.ok) throw new Error(typeof result.error==="string"?result.error:"Generation failed");
    controller.signal.throwIfAborted();
    const next=compileScene(result.scene);
    const old=runtime; runtime=next; resize(); old.dispose();
    time=0; previous=undefined; playing=false; button.textContent="Play";
    slider.max=String(runtime.spec.duration); slider.value="0";
    status.textContent="Revision ready to review.";
  } catch(error) {
    status.textContent=controller.signal.aborted?"Cancelled. Previous scene retained.":error instanceof Error?error.message:"Generation failed";
  } finally {active=undefined;submit.disabled=false;cancel.disabled=true;}
});
window.addEventListener("pagehide", (event) => {
  if (event.persisted) return;
  active?.abort();
  observer.disconnect();
  renderer.setAnimationLoop(null);
  runtime.dispose();
  renderer.dispose();
}, {once:true});
