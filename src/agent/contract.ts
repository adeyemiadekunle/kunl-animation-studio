import { parseScene, type SceneSpec } from "../scene/schema";

export interface SceneProposalRequest {
  instruction: string;
  existingScene?: SceneSpec;
}

export interface SceneProvider {
  propose(request: SceneProposalRequest, signal: AbortSignal): Promise<unknown>;
}

// No network/model provider is wired yet. Treat provider output as untrusted.
export async function proposeScene(provider: SceneProvider, request: SceneProposalRequest, signal: AbortSignal): Promise<SceneSpec> {
  const instruction = request.instruction.trim();
  if (!instruction || instruction.length > 20000) throw new Error("Invalid instruction length");
  const existingScene = request.existingScene ? parseScene(request.existingScene) : undefined;
  signal.throwIfAborted();
  const result = await provider.propose({instruction, existingScene}, signal);
  signal.throwIfAborted();
  return parseScene(result);
}
