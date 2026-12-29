"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import DesignCredit from "@/components/design-credit";

// Keep the original skin IDs so saved selections still match the same bikes.
const riders = {nima:"سینا", sina:"نیما"};
import { createRide, hz, score, speedAt } from "@/ride/engine.mjs";
import { number } from "@/components/store-format";

const keys={ArrowUp:"U",ArrowDown:"D",ArrowLeft:"L",ArrowRight:"R"," ":"U"};
const controls=[["L","←","چپ"],["D","↓","سر خوردن"],["U","↑","پرش"],["R","→","راست"]];
function approachingObstacle(state, rules) {
  const ahead=state.objects.find(o=>o.type!=="coin" && o.lane===state.lane && o.z>state.distance);
  if(!ahead || state.jump || state.slide)return "";
  const time=(ahead.z-state.distance)/speedAt(state.tick, rules);
  if(time>1.3)return "";
  if(ahead.type==="peykan"||ahead.type==="pride")return "خط عوض کن";
  const gate=ahead.type==="gate";
  if(time>.6)return gate?"آمادهٔ سر خوردن":"آمادهٔ پرش";
  return gate?"↓ سر بخور":"↑ بپر";
}

async function send(body) {
  const res=await fetch("/api/ride",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(!res.ok) throw new Error(String(res.status));
  return res.json();
}

export default function Ride({signed,best,code,initialRules}) {
  const [rules,setRules]=useState(initialRules);
  const {prizes}=rules;
  const canvas=useRef(null), game=useRef(null), touch=useRef(null), scene=useRef(null);
  const [mode,setMode]=useState("intro"), [record,setRecord]=useState(best);
  const [reward,setReward]=useState(code),[copied,setCopied]=useState(false);
  const [hud,setHud]=useState({coins:0,score:0});
  const [result,setResult]=useState(null), [error,setError]=useState("");
  const [bike,setBike]=useState(0);
  const [character,setCharacter]=useState("nima");
  function choose(id){
    setCharacter(id);
    try { localStorage.setItem("ride-character",id); } catch {}
  }
  const [ready,setReady]=useState(false);

  useEffect(()=>{
    let live=true;
    Promise.resolve().then(()=>{
      if(live)try { if(localStorage.getItem("ride-character")==="sina")setCharacter("sina"); } catch {}
    });
    import("@/ride/scene").then(async ({makeScene})=>{
      if(!live)return;
      const world=await makeScene(canvas.current);
      if(!live){world.dispose();return;}
      scene.current=world;
      scene.current.warmup(createRide(0,initialRules).state);
      if(!signed)try {setRecord(Number(localStorage.getItem('ride-best'))||0);} catch {}
      setReady(true);
    }).catch(()=>{if(live)setError("اجرای سه‌بعدی ممکن نشد. پشتیبانی WebGL مرورگر را بررسی کنید.")});
    return ()=>{live=false;scene.current?.dispose();};
  },[signed,initialRules]);

  async function begin(){
    setError(""); setMode("loading"); setResult(null);setCopied(false);
    try {
      const session=signed ? await send({action:"start"}) : {
        seed:Math.floor(Math.random()*2**32),
        rules:await fetch("/api/ride",{cache:"no-store"}).then(res=>res.ok?res.json():initialRules).catch(()=>initialRules),
      };
      setRules(session.rules);
      if(signed)setRecord(session.best);
      game.current={...createRide(session.seed,session.rules),rules:session.rules,character,bike,moves:[],run:session.run,queued:null};
      setHud({score:0,coins:0});

      setMode("running");
    } catch(e) {
      setError(e.message==="429"?"دو ثانیه صبر کنید و دوباره شروع کنید.":"شروع بازی ممکن نشد. اتصال و ورود به حساب را بررسی کنید.");
      setMode("intro");
    }
  }

  async function finish(){
    const {state,moves,run}=game.current;
    const points=score(state);
    setError("");setMode("saving");
    try {
      const report=signed ? await send({action:"finish",run,moves,ticks:state.tick}) :
        {score:points,coins:state.coins,best:Math.max(record,points)};
      if(!signed)try{localStorage.setItem("ride-best",String(report.best));}catch{}
      setRecord(report.best);setResult(report);
      if(report.code)setReward(report.code);
      setMode("end");
    } catch (e) {
      if(["401","409","422"].includes(e.message)){
        setMode("end");
        setError("این دور دیگر معتبر نیست. صفحه را تازه کنید و دوباره بازی کنید.");
        return;
      }
      setMode("failed"); setError("نتیجه ثبت نشد. دوباره تلاش کنید یا بازی تازه‌ای شروع کنید.");
    }
  }

  useEffect(()=>{
    if(mode!=="running")return;
    const g=game.current;
    let last=performance.now(),acc=0,id,lastHud=-Infinity,previousCoins=-1,lastDraw=-Infinity;
    const previous={};
    function snapshot(){
      const {x,y,lane,distance,slide}=g.state;
      Object.assign(previous,{x,y,lane,distance,slide});
    }
    snapshot();
    function frame(now){
      acc+=Math.max(0,Math.min(150,now-last));
      last=now;

      while(acc>=1000/hz){
        acc-=1000/hz;
        snapshot();
        const action=g.queued;
        g.queued=null;
        if(!g.step(action))g.step();
        else if(action)g.moves.push([g.state.tick-1,action]);
        if(g.state.crashed)break;
      }
      if(now-lastDraw>=15 || g.state.crashed){
        scene.current.draw(g.state,previous,g.state.crashed?1:acc*hz/1000,now,g.character,g.bike);
        lastDraw=now;
      }
      if(now-lastHud>=80 || g.state.coins!==previousCoins || g.state.crashed){
        lastHud=now;
        previousCoins=g.state.coins;
        setHud({score:score(g.state),coins:g.state.coins,hint:approachingObstacle(g.state,g.rules)});
      }
      if(g.state.crashed){finish();return;}
      id=requestAnimationFrame(frame);
    }
    function key(e){
      if(e.key==="Escape")setMode("paused");
      if(keys[e.key]){e.preventDefault();if(!e.repeat)g.queued=keys[e.key];}
    }
    function hide(){if(document.hidden)setMode("paused");}
    id=requestAnimationFrame(frame);
    window.addEventListener("keydown",key);
    document.addEventListener("visibilitychange",hide);
    return ()=>{cancelAnimationFrame(id);window.removeEventListener("keydown",key);document.removeEventListener("visibilitychange",hide);};
    // Each run owns a single animation loop, including its initial record.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[mode]);

  const intro=mode==="intro"||mode==="loading";
  return <div className="ride-world">
    <canvas ref={canvas} hidden={intro} aria-label="مسیر سه‌خطهٔ ساحلی"
      onPointerDown={e=>{touch.current=[e.clientX,e.clientY];e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerUp={e=>{
        if(!touch.current||mode!=="running")return;
        const dx=e.clientX-touch.current[0],dy=e.clientY-touch.current[1];
        touch.current=null;
        if(Math.max(Math.abs(dx),Math.abs(dy))>20)game.current.queued=Math.abs(dx)>Math.abs(dy)?(dx>0?"R":"L"):(dy>0?"D":"U");
      }} />
    {mode==="running" ? <>
      <div className="ride-hud">
        <span>امتیاز <b>{number(hud.score)}</b></span>
        <span><i className="ride-coin" />{number(hud.coins)}</span>
        <button aria-label="مکث" onClick={()=>setMode("paused")}>Ⅱ</button>
      </div>
      {hud.hint && <span className="ride-hint">{hud.hint}</span>}
      <div className="ride-keys" dir="ltr">{controls.map(([action,symbol,label])=>
        <button key={action} onClick={()=>{game.current.queued=action;}}>{symbol}<small>{label}</small></button>)}</div>
    </> : <div className="ride-overlay">
      <section className={intro?"ride-lobby":"ride-result"}>
        <div className="ride-copy">
          <div className="ride-top">
            <Link className="ride-exit" href="/">→ فروشگاه</Link>
            <span>رکورد {signed?"شما":"تمرینی"} ‌{number(record)}</span>
          </div>
          {intro ? <>
            <div className="ride-heading">
              <div className="ride-kicker">بابلسر تا دریاکنار</div>
              <h1>رکاب <em>ساحلی</em></h1>
            </div>
            <fieldset className="ride-choices" disabled={mode==="loading"}>
              <legend>دوچرخه‌سوارت رو انتخاب کن</legend>
              <div>
                {Object.entries(riders).map(([id,name])=>
                  <label key={id} className={"ride-choice "+id}>
                    <input type="radio" name="rider" value={id} checked={character===id} onChange={()=>choose(id)}/>
                    <span aria-hidden="true">{character===id?"✓":""}</span>
                    <strong>{name}</strong>
                  </label>)}
              </div>
            </fieldset>
            <fieldset className="bike-picker" disabled={mode==="loading"}>
              <legend>طرح دوچرخه</legend>
              {["قرمز کوهستان","مشکی","سفید شهری","فیروزه‌ای","آبی","قرمز جاده","کلاسیک","نارنجی"].map((name,i)=>
                <label key={name} title={name} style={{backgroundPosition: (i%4)*100/3+"% "+(i<4?0:100)+"%"}}>
                  <input type="radio" name="bike" aria-label={name} checked={bike===i} onChange={()=>setBike(i)} />
                </label>)}
            </fieldset>
            <p>با کشیدن انگشت یا کلیدهای جهت‌دار خط عوض کن، بپر و از زیر مانع رد شو.</p>
            <div className="ride-prizes">{prizes.map(([min,amount])=><div key={min}>
              <b><i className="ride-coin"/>{number(min)} سکه</b><span>{number(amount)} تومان</span>
            </div>)}</div>
            <details className="ride-terms">
              <summary>شرایط دریافت تخفیف</summary>
              <p>بعد از ورود، اولین دور با حداقل {number(prizes[0][0])} سکه در هر روز به وقت تهران جایزه می‌گیرد. کد شخصی یک‌بارمصرف با اعتبار ۲۴ ساعت برای خرید حداقل ۵۰۰ هزار تومان است و هنگام ثبت سفارش مصرف می‌شود.</p>
            </details>
          </> : <>
            <span aria-hidden="true" className="bike-result" style={{backgroundPosition:(bike%4)*100/3+"% "+(bike<4?0:100)+"%"}} />
            <div className="ride-kicker">رکاب ساحلی با {riders[character]}</div>
            <h1>{mode==="paused"?"مکث":mode==="saving"?"ثبت نتیجه…":"پایان مسیر"}</h1>
            <p>امتیاز {number(hud.score)} · {number(hud.coins)} سکه</p>
          </>}
          {result&&signed&&<p>{result.code ? `${number(result.amount)} تومان تخفیف گرفتی!` : result.dailyLimit ? "جایزهٔ امروز را قبلاً گرفتی." : `برای جایزه حداقل ${number(prizes[0][0])} سکه جمع کن.`}</p>}
          {reward&&<div className="ride-reward">
            <code dir="ltr">{reward}</code>
            <button onClick={async()=>{
              try {
                await navigator.clipboard.writeText(reward);
                setCopied(true);
                setError("");
              } catch {
                setError("کپی خودکار ممکن نشد. کد را انتخاب و کپی کنید.");
              }
            }}>{copied?"کپی شد":"کپی کد"}</button>
            <Link href="/cart">سبد خرید ←</Link>
          </div>}
          {error&&<p role="alert">{error}</p>}
          {mode==="failed"&&<button className="ride-go" onClick={finish}>تلاش برای ثبت دوباره</button>}
          {mode==="paused"?<button className="ride-go" onClick={()=>setMode("running")}>ادامهٔ بازی</button>:
          mode!=="saving"&&<>
            <button className={signed?"ride-go":"ride-go ride-practice"} disabled={!ready||mode==="loading"} onClick={begin}>
              {!ready||mode==="loading"?"در حال آماده‌سازی…":(intro?"شروع بازی با ":"دوباره با ")+riders[character]+(signed?"":" · تمرینی")}
            </button>
            {!signed&&<Link className="ride-login" href="/login?next=ride">ورود برای بازی با جایزه ←</Link>}
            {!intro&&<button className="ride-switch" onClick={()=>{setResult(null);setError("");setMode("intro");}}>تغییر دوچرخه‌سوار</button>}
          </>}
        </div>
        {!intro && mode!=="paused" && <aside className="ride-branch">
          <strong>فروشگاه مستر بایک</strong>
          <span>مازندران، بابلسر، جنب دریاکنار</span>
          <a href="https://www.instagram.com/mrbikebbl/" target="_blank" rel="noopener noreferrer">فالو کنید <bdi dir="ltr">@mrbikebbl</bdi></a>
        </aside>}
        <footer className="ride-credit"><DesignCredit /></footer>
      </section>
    </div>}
  </div>;
}
