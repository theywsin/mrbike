// Fixed 30 Hz physics shared by the browser and the server replay.
export const hz = 30;
export const speedAt = tick => Math.min(30, 14 + tick / 150);
export const prizes = [[5, 20000], [15, 50000], [30, 100000]];
export const prize = coins => prizes.filter(([min]) => coins >= min).at(-1)?.[1] ?? 0;
export const score = state => Math.floor(state.distance) + state.coins * 25;
export function createRide(seed) {
  let bits = seed;
  function random(n) {
    bits = (Math.imul(bits, 1664525) + 1013904223) >>> 0;
    return Math.floor(bits / 4294967296 * n);
  }
  const state = { tick: 0, distance: 0, lane: 0, x: 0, y: 0, jump: 0, slide: 0,
    coins: 0, objects: [], crashed: false, next: 0, last: -5 };
  function extend() {
    while (state.next < state.distance + 90) {
      const z = state.next;
      const lane = z <= 72 ? 0 : random(3) - 1;
      for (const offset of [9, 17]) state.objects.push({ z:z+offset, lane, type:"coin" });
      // One open escape lane beside each tutorial obstacle.
      if (z === 0) state.objects.push({z:22, lane:-1, type:"peykan"});
      if (z === 36) state.objects.push({z:58, lane:1, type:"pride"});
      const type = z === 72 ? "pride" : z === 36 ? "gate" : z ? ["cone","peykan","pride","barrier","gate"][random(5)] : "cone";
      state.objects.push({ z:z+28, lane, type });
      if (z > 130 && random(3)) state.objects.push({z:z+28, lane:lane===1 ? 0 : lane+1, type:"barrier"});
      state.next += 36;
    }
  }
  extend();
  function step(action) {
    if (state.crashed) return false;
    const s = state;
    if (action) {
      if (s.tick - s.last < 4) return false;
      if (action === "L" || action === "R") s.lane = Math.min(1,Math.max(-1,s.lane+(action==="L"?-1:1)));
      else if (action === "U" && !s.jump && !s.slide) s.jump = 24;
      else if (action === "D" && !s.jump && !s.slide) s.slide = 25;
      else return false;
      s.last=s.tick;
    }
    s.x += Math.max(-.2, Math.min(.2, s.lane-s.x));
    const t = 1-s.jump/24;
    s.y = 5.6*t*(1-t);
    if (s.jump) s.jump--;
    if (s.slide) s.slide--;
    s.tick++;
    s.distance += speedAt(s.tick)/hz;
    for (const o of s.objects) {
      const dz=o.z-s.distance;
      if (dz>3) break;
      if (Math.abs(o.lane-s.x)>.52) continue;
      if (o.type==="coin") {
        if (!o.taken && Math.abs(dz)<.75) { s.coins++; o.taken=true; }
      } else if (Math.abs(dz)<(o.type==="peykan"||o.type==="pride"?2.1:.7)) {
        if (o.type==="gate" ? !s.slide : o.type==="cone" ? s.y<.65 : o.type==="barrier" ? s.y<.89 : true) s.crashed=true;
      }
    }
    while (s.objects[0].z<s.distance-8) s.objects.shift();
    extend();
    return true;
  }
  return {state,step};
}

export function replay(seed, ticks, moves) {
  if (!Number.isInteger(ticks) || ticks<1 || ticks>108000 || !Array.isArray(moves) || moves.length>27000) return null;
  let previous=-4;
  for (const m of moves) {
    if (!Array.isArray(m)||m.length!==2||!Number.isInteger(m[0])||m[0]<previous+4||m[0]>=ticks||!["U","D","L","R"].includes(m[1])) return null;
    previous=m[0];
  }
  const {state,step}=createRide(seed);
  let i=0;
  while (state.tick<ticks) {
    const action=moves[i]?.[0]===state.tick ? moves[i++][1] : undefined;
    if (!step(action)) return null;
  }
  return state.crashed ? state : null;
}
