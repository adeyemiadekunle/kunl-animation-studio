import { defineConfig, loadEnv } from "vite";
import { z } from "zod";
import { generateScene } from "./src/agent/openai-compatible";
import { parseScene } from "./src/scene/schema";

const requestSchema = z.object({instruction:z.string().trim().min(1).max(20000),existingScene:z.unknown().optional()}).strict();
export default defineConfig(({mode}) => {
  const env = {...loadEnv(mode, process.cwd(), "KUNL_"), ...process.env};
  return {
    server:{host:"127.0.0.1",cors:false},
    plugins:[{
      name:"kunl-local-scene-api",
      configureServer(server) {
        server.middlewares.use("/api/scene", async (req,res) => {
          const send = (status:number, payload:unknown) => {
            if (res.destroyed || res.writableEnded) return;
            res.statusCode=status; res.setHeader("Content-Type","application/json");
            res.setHeader("Cache-Control","no-store"); res.end(JSON.stringify(payload));
          };
          if (req.method !== "POST") {send(405,{error:"POST required"});return;}
          const host = req.headers.host ?? "";
          if (!/^(127\.0\.0\.1|localhost|\[::1\])(:[0-9]+)?$/.test(host) || req.headers.origin !== "http://"+host || !req.headers["content-type"]?.startsWith("application/json")) {
            send(403,{error:"Local same-origin JSON requests only"});return;
          }
          if (!env.KUNL_MODEL_BASE_URL || !env.KUNL_MODEL_NAME) {send(503,{error:"Set KUNL_MODEL_BASE_URL and KUNL_MODEL_NAME in .env.local"});return;}
          const controller = new AbortController();
          const timer = setTimeout(()=>controller.abort(),60000);
          res.on("close",()=>controller.abort());
          try {
            let bytes=0; const chunks:Buffer[]=[];
            for await (const chunk of req) {
              const data=Buffer.from(chunk); bytes+=data.length;
              if (bytes>1_000_000) {send(413,{error:"Request too large"});return;}
              chunks.push(data);
            }
            let request;
            try {
              const input=requestSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
              request={instruction:input.instruction,existingScene:input.existingScene === undefined ? undefined : parseScene(input.existingScene)};
            } catch {send(400,{error:"Invalid scene request"});return;}
            try {
              const scene=await generateScene({baseUrl:env.KUNL_MODEL_BASE_URL,model:env.KUNL_MODEL_NAME,apiKey:env.KUNL_MODEL_API_KEY},request,controller.signal);
              send(200,{scene});
            } catch {send(controller.signal.aborted?504:502,{error:controller.signal.aborted?"Generation cancelled or timed out":"Model generation failed; check local provider configuration and try again."});}
          } catch {send(400,{error:"Could not read request"});}
          finally {clearTimeout(timer);}
        });
      }
    }]
  };
});
