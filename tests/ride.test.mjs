import test from "node:test";
import assert from "node:assert/strict";
import {createRide,replay,prize,score,speedAt} from "../src/ride/engine.mjs";

test("idle rider crashes before qualifying, jump clears cone, slide clears gate",()=>{
  for(const seed of [1,999,4294967295]){
    const {state,step}=createRide(seed);
    while(!state.crashed)step();
    assert.equal(state.coins,2);
    assert.equal(prize(state.coins),0);
    const ride=createRide(seed);
    const moves=[[35,"U"],[94,"D"]];
    for(let i=0;i<120;i++)ride.step(moves.find(([t])=>t===i)?.[1]);
    assert.ok(!ride.state.crashed);
    assert.equal(ride.state.coins,4);
    while(!ride.state.crashed)ride.step();
    assert.equal(ride.state.coins,6);
    const verified=replay(seed,ride.state.tick,moves);
    assert.equal(score(verified),score(ride.state));
    assert.equal(replay(seed,ride.state.tick+1,moves),null);
  }
});
test("reject malformed inputs, unfinished runs and impossible timing",()=>{
  for(const moves of [[[1,"L"],[2,"R"]],[[0,"fake"]],[[0,"U"],[4,"D"]],[[0.1,"R"]],[[99,"L"]]]){
    assert.equal(replay(4,80,moves),null);
  }
  assert.equal(replay(4,20,[]),null);
  assert.equal(replay(4,108001,[]),null);
});
test("lane changes stay on the road and awards use exact thresholds",()=>{
  const {step,state}=createRide(21);
  for(let i=0;i<12;i++)step(i%5===0?"L":undefined);
  assert.equal(state.x,-1);
  assert.deepEqual([4,5,14,15,29,30,400].map(coins => prize(coins)),[0,20000,20000,50000,50000,10000000,10000000]);
});

test("two coins per 36 m and a capped acceleration curve",()=>{
  assert.equal(speedAt(0),18);
  assert.equal(speedAt(1200),27);
  assert.equal(speedAt(2400),36);
  assert.equal(speedAt(5000),36);
  const {state}=createRide(123);
  for(const z of [0,36,72]){
    assert.equal(state.objects.filter(o=>o.type==="coin" && o.z>=z && o.z<z+36).length,2);
  }
  assert.ok(state.objects.every((o,i,all)=>!i||all[i-1].z<=o.z));
});

test("all three lanes stay traversable at top speed with matching server replay",()=>{
  for(const seed of [0,7265,0xffffffff]){
    const {state,step}=createRide(seed);
    const moves=[];
    while(!state.crashed && state.tick<7200){
      const blocked=state.objects.filter(o=>o.type!=="coin" &&
        o.z>state.distance-2.2 && o.z<state.distance+Math.min(14,speedAt(state.tick)*.66));
      let action;
      if(state.tick-state.last>=5 && blocked.some(o=>o.lane===state.lane)){
        const target=[0,-1,1].find(lane=>!blocked.some(o=>o.lane===lane));
        assert.notEqual(target,undefined);
        action=target<state.lane?"L":"R";
        moves.push([state.tick,action]);
      }
      assert.ok(step(action));
    }
    assert.equal(state.tick,7200);
    while(!state.crashed)step();
    const verified=replay(seed,state.tick,moves);
    assert.equal(verified.coins,state.coins);
    assert.equal(score(verified),score(state));
  }
});

test("every allowed coin density and speed keeps the opening coins and obstacle detectable", () => {
  for (const coinCount of [1,2,3,4]) {
    for (let speed = 8; speed <= 40; speed++) {
      const rules = { startSpeed:speed, maxSpeed:speed, coinCount };
      const {state,step} = createRide(10, rules);
      assert.ok(state.objects.every((o,i,all) => !i || all[i-1].z <= o.z));
      while (!state.crashed && state.tick < 120) step();
      assert.ok(state.crashed && Math.abs(state.distance-28) < .7);
      assert.equal(state.coins, coinCount);
      assert.equal(replay(10,state.tick,[],rules).coins,coinCount);
    }
  }
});

test("after the tutorial each row blocks two distinct lanes", () => {
  for (let seed=1;seed<=50;seed++) {
    const {state}=createRide(seed);
    const lanes=state.objects.filter(o=>o.z===100 && o.type!=="coin").map(o=>o.lane);
    assert.equal(new Set(lanes).size,2);
  }
});

test("four obstacles every 36 m with reachable gaps even at the admin speed limit",()=>{
  for (const seed of [0,1,132,4294967295]){
    const rules={startSpeed:40,maxSpeed:40,coinCount:4};
    const {state,step}=createRide(seed,rules);
    let previous=0;
    for(let i=0;i<500;i++){
      const z=10+i*18;
      const row=state.objects.filter(o=>o.z===z && o.type!=="coin");
      assert.equal(row.length,2);
      const gaps=[-1,0,1].filter(lane=>!row.some(o=>o.lane===lane));
      assert.equal(gaps.length,1);
      const [target]=gaps;
      assert.ok(Math.abs(target-previous)<=1);
      const action=target===previous?undefined:target>previous?"R":"L";
      assert.ok(step(action));
      while(state.distance<z+3) assert.ok(step());
      assert.equal(state.crashed,false);
      previous=target;
    }
  }
});
