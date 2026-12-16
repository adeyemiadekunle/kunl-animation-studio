import { describe, expect, it } from "vitest";
import { compileScene, sampleTrack } from "./runtime";
import { marketScene } from "./example";
import { parseScene } from "./schema";
import { proposeScene } from "../agent/contract";

describe("scene foundation", () => {
  it("rejects duplicate identities and unordered tracks", () => {
    expect(() => parseScene({...marketScene, objects:[marketScene.objects[0],marketScene.objects[0]]})).toThrow();
    expect(() => parseScene({...marketScene, camera:{...marketScene.camera, position:[{time:0,position:[0,0,0]},{time:0,position:[1,1,1]}]}})).toThrow();
  });
  it("interpolates and clamps positions", () => {
    const track = [{time:0,position:[0,0,0] as [number,number,number]},{time:8,position:[8,4,2] as [number,number,number]}];
    expect(sampleTrack(track,4)).toEqual([4,2,1]);
    expect(sampleTrack(track,99)).toEqual([8,4,2]);
  });
  it("seeks independently of previous playback state", () => {
    const runtime = compileScene(marketScene);
    try {
      runtime.seek(4);
      const camera = runtime.camera.position.toArray();
      expect(runtime.objects.get("bus")?.position.toArray()).toEqual([0,0.85,0]);
      runtime.seek(8);
      runtime.seek(4);
      expect(runtime.camera.position.toArray()).toEqual(camera);
      expect(runtime.objects.get("bus")?.position.toArray()).toEqual([0,0.85,0]);
      expect(() => runtime.seek(NaN)).toThrow();
    } finally {runtime.dispose();}
  });
  it("validates model proposals and respects cancellation", async () => {
    const controller = new AbortController();
    await expect(proposeScene({propose:async()=>marketScene},{instruction:"Build a market"},controller.signal)).resolves.toEqual(marketScene);
    await expect(proposeScene({propose:async()=>({})},{instruction:"Build a market"},controller.signal)).rejects.toThrow();
    controller.abort();
    await expect(proposeScene({propose:async()=>marketScene},{instruction:"Build a market"},controller.signal)).rejects.toThrow();
  });
});
