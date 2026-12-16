import { parseScene } from "./schema";

const buildings = Array.from({length: 8}, (_, i) => {
  const x = (i % 4) * 7 - 10.5, z = i < 4 ? -8 : 8;
  return {id: "building_"+i, kind: "box", position: [x,3,z], size: [5,6,4], color: "#77736f"};
});
const stalls = Array.from({length: 10}, (_, i) => ({
  id: "stall_"+i, kind: "box", position: [(i%5)*4-8,0.9,i<5?-4.5:4.5], size: [2.5,1.8,1.8], color: "#a8a29e"
}));
export const marketScene = parseScene({
  version: 1, id: "market_blockout", title: "Market — descending establishing shot", duration: 8, fps: 24, background: "#d6d3d1",
  objects: [
    {id:"road",kind:"box",position:[0,-0.15,0],size:[40,0.3,25],color:"#525252"},
    ...buildings, ...stalls,
    {id:"bus",kind:"box",position:[-12,0.85,0],size:[3.5,1.7,1.7],color:"#eab308",motion:[
      {time:0,position:[-12,0.85,0]}, {time:8,position:[12,0.85,0]}
    ]}
  ],
  camera: {
    fov: 55,
    position: [{time:0,position:[-12,22,14]},{time:4,position:[-5,9,10]},{time:8,position:[7,3,7]}],
    target: [{time:0,position:[-8,0,0]},{time:8,position:[12,0.85,0]}]
  }
});
