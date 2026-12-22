// Looks at futures of a valley, and runs a jump ahead of its playback, off the game's own thread.
import { future } from '../sim/bets.js';
import { scout } from './scout.js';

let st = null;
let job = -1;
onmessage = ({ data }) => {
  if (data.st) (st = data.st), (job = data.job);
  if (job !== data.job) return;
  if (data.scout) return postMessage({ job, out: scout(st, data.years) });
  const out = [];
  for (let i = data.from; i < data.to; i++) out.push(future(st, data.years, i, data.tag));
  postMessage({ job, from: data.from, out });
};
