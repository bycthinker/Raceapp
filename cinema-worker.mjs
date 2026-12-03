import {makePlanner} from './cinema-core.mjs?v=09177';

let planner;
self.onmessage=({data})=>{
  if(data.track)planner=makePlanner(data.track);
  self.postMessage(planner.choose(data.room)??null);
};
