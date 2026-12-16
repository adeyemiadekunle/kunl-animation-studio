import { z } from "zod";

const coord = z.number().finite().min(-10000).max(10000);
const vec3 = z.tuple([coord, coord, coord]);
const positive = z.number().finite().positive().max(1000);
const id = z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const keyframe = z.object({ time: z.number().finite().min(0), position: vec3 }).strict();
const track = z.array(keyframe).min(1).max(500);
const object = z.object({
  id, kind: z.literal("box"), position: vec3, size: z.tuple([positive, positive, positive]),
  color, rotationY: z.number().finite().min(-Math.PI * 2).max(Math.PI * 2).default(0),
  motion: track.optional()
}).strict();

export const sceneSchema = z.object({
  version: z.literal(1),
  id,
  title: z.string().min(1).max(160),
  duration: z.number().finite().positive().max(120),
  fps: z.number().int().min(1).max(60),
  background: color,
  objects: z.array(object).min(1).max(2000),
  camera: z.object({
    fov: z.number().finite().min(15).max(100),
    position: track,
    target: track
  }).strict()
}).strict().superRefine((scene, ctx) => {
  const ids = new Set<string>();
  scene.objects.forEach((obj, i) => {
    if (ids.has(obj.id)) ctx.addIssue({code: "custom", path: ["objects", i, "id"], message: "Duplicate object ID"});
    ids.add(obj.id);
  });
  const validateTrack = (frames: z.infer<typeof track>, path: (string | number)[]) => {
    frames.forEach((frame, i) => {
      if (frame.time > scene.duration || (i === 0 && frame.time !== 0) || (i > 0 && frame.time <= frames[i-1].time)) {
        ctx.addIssue({code: "custom", path: [...path, i, "time"], message: "Track must start at 0 and increase strictly within scene duration"});
      }
    });
  };
  validateTrack(scene.camera.position, ["camera", "position"]);
  validateTrack(scene.camera.target, ["camera", "target"]);
  scene.objects.forEach((obj, i) => { if (obj.motion) validateTrack(obj.motion, ["objects", i, "motion"]); });
});

export type SceneSpec = z.infer<typeof sceneSchema>;
export type Vec3 = z.infer<typeof vec3>;
export type PositionTrack = z.infer<typeof track>;
export const parseScene = (input: unknown): SceneSpec => sceneSchema.parse(input);
