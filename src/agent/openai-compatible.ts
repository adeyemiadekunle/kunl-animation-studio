import { z } from "zod";
import { parseScene, type SceneSpec } from "../scene/schema";
import { proposeScene, type SceneProposalRequest, type SceneProvider } from "./contract";

export interface ModelConfig { baseUrl: string; model: string; apiKey?: string }
const LIMIT = 1_000_000;
const prompt = `You are a cinematic previsualisation director. Return ONLY one JSON object, no markdown. Build or revise a simple, coherent 3D blockout using world coordinates (Y up, metres, seconds). Preserve IDs on revisions unless removal is requested. Schema:
{version:1,id:"shot_id",title:"Shot title",duration:8,fps:24,background:"#d6d3d1",objects:[{id:"ground",kind:"box",position:[0,-0.1,0],size:[30,0.2,20],color:"#777777",rotationY:0},{id:"actor",kind:"box",position:[0,1,0],size:[1,2,1],color:"#eab308",motion:[{time:0,position:[0,1,0]},{time:8,position:[4,1,0]}]}],camera:{fov:55,position:[{time:0,position:[-8,6,10]}],target:[{time:0,position:[0,1,0]}]}}.
Every field shown is required except rotationY and motion. No extra fields. IDs are unique, ASCII letters/digits/underscore/hyphen, max 80. title max 160. duration >0 <=120; fps integer 1..60; fov 15..100. 1..2000 objects; sizes >0 <=1000, coordinates -10000..10000, hex colors. Tracks have 1..500 keys, start at zero, strictly increase, never exceed duration. RotationY in radians within +/-2pi. Use boxes for all geometry; no URLs, code or external assets. Choose readable framing and motion. Avoid intersecting objects where practical.`;

export async function readLimited(response: Response, limit = LIMIT): Promise<string> {
  if (!response.body) throw new Error("Empty model response");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, out = "";
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) return out + decoder.decode();
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error("Model response too large"); }
      out += decoder.decode(value, {stream:true});
    }
  } finally { reader.releaseLock(); }
}

export function createCompatibleProvider(config: ModelConfig, transport: typeof fetch = fetch): SceneProvider {
  const base = new URL(config.baseUrl);
  const local = ["localhost","127.0.0.1","[::1]"].includes(base.hostname);
  if (!(base.protocol === "https:" || (base.protocol === "http:" && local)) || base.username || base.password || base.search || base.hash) throw new Error("Invalid model base URL");
  if (!config.model.trim()) throw new Error("Model is required");
  const endpoint = new URL(base.href.replace(/\/?$/, "/") + "chat/completions");
  return {
    async propose(request, signal) {
      let feedback = "";
      for (let attempt = 0; attempt < 2; attempt++) {
        signal.throwIfAborted();
        const response = await transport(endpoint, {
          method:"POST", redirect:"error", signal,
          headers:{"Content-Type":"application/json", ...(config.apiKey ? {Authorization:"Bearer "+config.apiKey} : {})},
          body:JSON.stringify({model:config.model,messages:[
            {role:"system",content:prompt},
            {role:"user",content:JSON.stringify({instruction:request.instruction,existingScene:request.existingScene,validationFeedback:feedback || undefined})}
          ]})
        });
        if (!response.ok) { await response.body?.cancel(); throw new Error("Model request failed (HTTP "+response.status+")"); }
        const envelope = JSON.parse(await readLimited(response));
        const content: unknown = envelope?.choices?.[0]?.message?.content;
        if (typeof content !== "string") throw new Error("Model returned no text");
        try { return parseScene(JSON.parse(content)); }
        catch (error) {
          if (attempt === 1) throw new Error("Model could not produce a valid scene after two attempts");
          feedback = error instanceof z.ZodError ? error.issues.slice(0,10).map(x=>x.path.join(".")+": "+x.message).join("; ") : "Return valid JSON without markdown.";
        }
      }
      throw new Error("No valid scene");
    }
  };
}

export async function generateScene(config: ModelConfig, request: SceneProposalRequest, signal: AbortSignal): Promise<SceneSpec> {
  return proposeScene(createCompatibleProvider(config), request, signal);
}
