// Fixed 30 Hz physics shared by the browser and the server replay.
export const hz = 30;
export const defaultRules = {
  startSpeed: 18, maxSpeed: 36, coinCount: 2,
  prizes: [[5, 20000], [15, 50000], [30, 10000000]],
};
export function speedAt(tick, {startSpeed, maxSpeed} = defaultRules) {
  return Math.min(maxSpeed, startSpeed + (maxSpeed - startSpeed) * tick / (80 * hz));
}
export function prize(coins, {prizes} = defaultRules) {
  return prizes.filter(([min]) => coins >= min).at(-1)?.[1] ?? 0;
}
export const score = state => Math.floor(state.distance) + state.coins * 25;
export function createRide(seed, rules = defaultRules) {
  // The first row leaves the coin trail clear.
  const offsets = [[13], [9, 17], [5, 13, 21], [5, 10, 15, 20]][rules.coinCount - 1];
  let bits = seed;
  function random(n) {
    bits = (Math.imul(bits, 1664525) + 1013904223) >>> 0;
    return Math.floor(bits / 4294967296 * n);
  }
  const state = { tick: 0, distance: 0, lane: 0, x: 0, y: 0, jump: 0, slide: 0,
    coins: 0, objects: [], crashed: false, next: 0, last: -5 };
  let previousExit = 0;
  function extend() {
    while (state.next < state.distance + 90) {
      const z = state.next;
      // A player following the gaps never has to cross two lanes in 18 m.
      const lane = z <= 72 ? 0 : previousExit === 0 ? random(3)-1 : previousExit * random(2);
      const exit = z === 0 ? 1 : z === 36 ? -1 : lane === 0 ? (random(2) ? 1 : -1) : 0;
      previousExit = exit;
      const segment = offsets.map(offset => ({ z:z+offset, lane, type:"coin" }));
      for (const side of [-1,0,1]) {
        if (side === lane) continue;
        const type = z < 72 ? "cone" : ["cone","barrier","gate"][random(3)];
        segment.push({z:z+10, lane:side, type});
      }
      const type = z === 0 ? "cone" : z === 36 ? "gate" : z === 72 ? "pride" :
        ["cone","peykan","pride","barrier","gate"][random(5)];
      segment.push({z:z+28, lane, type});
      segment.push({z:z+28, lane:-lane-exit, type:z===0 ? "peykan" : z===36 ? "pride" : random(2) ? "barrier" : "cone"});
      // step() stops scanning at the first distant object.
      state.objects.push(...segment.sort((a,b) => a.z-b.z));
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
    s.distance += speedAt(s.tick, rules)/hz;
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

export function replay(seed, ticks, moves, rules = defaultRules) {
  if (!Number.isInteger(ticks) || ticks<1 || ticks>108000 || !Array.isArray(moves) || moves.length>27000) return null;
  let previous=-4;
  for (const m of moves) {
    if (!Array.isArray(m)||m.length!==2||!Number.isInteger(m[0])||m[0]<previous+4||m[0]>=ticks||!["U","D","L","R"].includes(m[1])) return null;
    previous=m[0];
  }
  const {state,step}=createRide(seed, rules);
  let i=0;
  while (state.tick<ticks) {
    const action=moves[i]?.[0]===state.tick ? moves[i++][1] : undefined;
    if (!step(action)) return null;
  }
  return state.crashed ? state : null;
}
