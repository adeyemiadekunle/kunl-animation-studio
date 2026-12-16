import { describe, expect, it, vi } from "vitest";
import { createCompatibleProvider } from "./openai-compatible";
import { proposeScene } from "./contract";
import { marketScene } from "../scene/example";

const config={baseUrl:"https://example.test/v1",model:"test-model",apiKey:"test-key"};
const wrap=(content:string)=>new Response(JSON.stringify({choices:[{message:{content}}]}));
const signal=()=>new AbortController().signal;

describe("compatible model adapter",()=>{
  it("validates output and sends credentials only to configured provider",async()=>{
    const transport=vi.fn<typeof fetch>().mockResolvedValue(wrap(JSON.stringify(marketScene)));
    const provider=createCompatibleProvider(config,transport);
    await expect(proposeScene(provider,{instruction:"Make a market"},signal())).resolves.toEqual(marketScene);
    const [url,options]=transport.mock.calls[0];
    expect(String(url)).toBe("https://example.test/v1/chat/completions");
    expect(options?.headers).toMatchObject({Authorization:"Bearer test-key"});
    expect(options?.redirect).toBe("error");
  });
  it("allows one repair attempt on invalid scene data",async()=>{
    const transport=vi.fn<typeof fetch>().mockResolvedValueOnce(wrap("{}")).mockResolvedValueOnce(wrap(JSON.stringify(marketScene)));
    await expect(proposeScene(createCompatibleProvider(config,transport),{instruction:"Make a market"},signal())).resolves.toEqual(marketScene);
    expect(transport).toHaveBeenCalledTimes(2);
    expect(String(transport.mock.calls[1][1]?.body)).toContain("validationFeedback");
  });
  it("stops after two invalid responses and never retries HTTP errors",async()=>{
    const transport=vi.fn<typeof fetch>().mockImplementation(async()=>wrap("{}"));
    await expect(proposeScene(createCompatibleProvider(config,transport),{instruction:"Make a market"},signal())).rejects.toThrow("two attempts");
    expect(transport).toHaveBeenCalledTimes(2);
    const failed=vi.fn<typeof fetch>().mockResolvedValue(new Response("",{status:429}));
    await expect(proposeScene(createCompatibleProvider(config,failed),{instruction:"Make a market"},signal())).rejects.toThrow("429");
    expect(failed).toHaveBeenCalledTimes(1);
  });
  it("rejects insecure remote endpoints and pre-aborted requests",async()=>{
    const transport=vi.fn<typeof fetch>();
    expect(()=>createCompatibleProvider({...config,baseUrl:"http://example.test/v1"},transport)).toThrow();
    const controller=new AbortController(); controller.abort();
    await expect(proposeScene(createCompatibleProvider(config,transport),{instruction:"Make a market"},controller.signal)).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
  });
});
