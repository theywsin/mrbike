"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { createRideAudio } from "@/ride/audio";
import { Icon } from "@/components/store-icon";
import DesignCredit from "@/components/design-credit";

// Keep the original skin IDs so saved selections still match the same bikes.
const riders = {nima:"سینا", sina:"نیما"};
import { createRide, hz, score, speedAt } from "@/ride/engine.mjs";
import { number } from "@/components/store-format";

const bikes=["قرمز کوهستان","مشکی","سفید شهری","فیروزه‌ای","آبی","قرمز جاده","کلاسیک","نارنجی"];
function Garage({bike,onSelect,disabled}) {
  const swipe=useRef(null);
  function move(delta) {
    if(!disabled)onSelect((bike+delta+bikes.length)%bikes.length);
  }
  return <fieldset className="bike-picker" disabled={disabled}>
    <legend>انتخاب دوچرخه <span>{number(bike+1)} از {number(bikes.length)}</span></legend>
    <div className="bike-stage"
      onPointerDown={event=>{
        if(event.target.closest("button"))return;
        swipe.current=event.clientX;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerCancel={()=>{swipe.current=null;}}
      onPointerUp={event=>{
        if(swipe.current===null)return;
        const dx=event.clientX-swipe.current;
        swipe.current=null;
        if(Math.abs(dx)>32)move(dx>0?1:-1);
      }}>
      <button type="button" aria-label="دوچرخه قبلی" onClick={()=>move(-1)}><Icon name="chevron"/></button>
      <span className="garage-bike" key={bike} aria-hidden="true" style={{backgroundPosition:(bike%4)*100/3+"% "+(bike<4?0:100)+"%"}}/>
      <strong aria-live="polite">{bikes[bike]}</strong>
      <button type="button" aria-label="دوچرخه بعدی" onClick={()=>move(1)}><Icon name="chevron"/></button>
    </div>
    <div className="bike-strip">
      {bikes.map((name,i)=><label key={name} title={name}>
        <span aria-hidden="true" style={{backgroundPosition:(i%4)*100/3+"% "+(i<4?0:100)+"%"}} />
        <input type="radio" name="bike" aria-label={name} checked={bike===i} onChange={()=>onSelect(i)} />
      </label>)}
    </div>
  </fieldset>;
}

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
  const [hud,setHud]=useState({coins:0,score:0,distance:0});
  const [result,setResult]=useState(null), [error,setError]=useState("");
  const guide=useRef(null);
  const [bike,setBike]=useState(0);
  function chooseBike(index){
    setBike(index);
    try {localStorage.setItem("ride-bike",String(index));} catch {}
  }
  const [character,setCharacter]=useState("nima");
  function choose(id){
    setCharacter(id);
    try { localStorage.setItem("ride-character",id); } catch {}
  }
  const [ready,setReady]=useState(false);
  const audio=useRef(null);
  const [muted,setMuted]=useState(false);
  useEffect(()=>{
    try { audio.current=createRideAudio(); } catch { return; }
    try {
      if(localStorage.getItem("ride-muted")==="1") Promise.resolve().then(()=>setMuted(true));
    } catch {}
    return ()=>{audio.current?.dispose();audio.current=null;};
  },[]);

  function toggleAudio(){
    if(!muted) audio.current?.stop();
    else if(mode==="running") audio.current?.resume();
    setMuted(!muted);
    try { localStorage.setItem("ride-muted",muted?"0":"1"); } catch {}
  }
  const soundButton=<button type="button" className="ride-sound" aria-label="صدای بازی" aria-pressed={!muted}
    disabled={mode==="loading"} onClick={toggleAudio}>
    <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4 5 9H2v6h3l6 5Z" />
      <path d={muted?"m16 9 6 6m0-6-6 6":"M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"} />
    </svg>
  </button>;

  useEffect(()=>{
    let live=true;
    Promise.resolve().then(()=>{
      if(live)try {
        if(localStorage.getItem("ride-character")==="sina")setCharacter("sina");
        const saved=Number(localStorage.getItem("ride-bike"));
        if(Number.isInteger(saved) && bikes[saved])setBike(saved);
      } catch {}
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
    if(!muted)audio.current?.resume(true);
    setError(""); setMode("loading"); setResult(null);setCopied(false);
    try {
      const session=signed ? await send({action:"start"}) : {
        seed:Math.floor(Math.random()*2**32),
        rules:await fetch("/api/ride",{cache:"no-store"}).then(res=>res.ok?res.json():initialRules).catch(()=>initialRules),
      };
      setRules(session.rules);
      if(signed)setRecord(session.best);
      game.current={...createRide(session.seed,session.rules),rules:session.rules,character,bike,moves:[],run:session.run,queued:null};
      setHud({score:0,coins:0,distance:0});

      setMode("running");
    } catch(e) {
      audio.current?.stop();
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
    if(mode==="paused")audio.current?.stop();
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
        const coins=g.state.coins;
        if(!g.step(action))g.step();
        else if(action){
          g.moves.push([g.state.tick-1,action]);
          if(!muted && action==="U")audio.current?.play("jump");
        }
        if(!muted && g.state.coins>coins)audio.current?.play("coin");
        if(g.state.crashed)break;
      }
      if(now-lastDraw>=15 || g.state.crashed){
        scene.current.draw(g.state,previous,g.state.crashed?1:acc*hz/1000,now,g.character,g.bike);
        lastDraw=now;
      }
      if(now-lastHud>=80 || g.state.coins!==previousCoins || g.state.crashed){
        lastHud=now;
        previousCoins=g.state.coins;
        setHud({distance:Math.floor(g.state.distance),score:score(g.state),coins:g.state.coins,hint:approachingObstacle(g.state,g.rules)});
      }
      if(g.state.crashed){if(!muted)audio.current?.crash();finish();return;}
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
  },[mode,muted]);

  const intro=mode==="intro"||mode==="loading";
  const nextPrize=prizes.find(([minimum])=>minimum>hud.coins);
  const top=<div className="ride-top">
    <Link className="ride-exit" href="/"><Icon name="arrow" size={18}/> فروشگاه</Link>
    <span className="ride-best">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 2v6m-5 0h10"/>
      </svg>
      رکورد {signed?"":"تمرینی "}{number(record)}
    </span>
    {soundButton}
  </div>;
  return <div className="ride-world">
    <canvas ref={canvas} hidden={intro} aria-label="مسیر سه‌خطهٔ ساحلی"
      onPointerDown={e=>{touch.current=[e.clientX,e.clientY];e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerCancel={()=>{touch.current=null;}}
      onPointerUp={e=>{
        if(!touch.current||mode!=="running")return;
        const dx=e.clientX-touch.current[0],dy=e.clientY-touch.current[1];
        touch.current=null;
        if(Math.max(Math.abs(dx),Math.abs(dy))>20)game.current.queued=Math.abs(dx)>Math.abs(dy)?(dx>0?"R":"L"):(dy>0?"D":"U");
      }} />
    {mode==="running" ? <>
      <div className="ride-hud">
        <span className="ride-score"><small>امتیاز</small><b>{number(hud.score)}</b></span>
        <span aria-label={number(hud.coins)+" سکه"}><i className="ride-coin" />{number(hud.coins)}
          {signed && nextPrize && <small>از {number(nextPrize[0])}</small>}
          <progress aria-label={signed?"پیشرفت تا جایزه":"پیشرفت تمرینی"} value={hud.coins} max={(nextPrize??prizes.at(-1))[0]} />
        </span>
        {soundButton}
        <button aria-label="مکث" onClick={()=>setMode("paused")}>Ⅱ</button>
      </div>
      {hud.hint && <span className="ride-hint">{hud.hint}</span>}
      <div className="ride-keys" dir="ltr">{controls.map(([action,symbol,label])=>
        <button key={action} aria-label={label} onPointerDown={e=>{if(e.button===0)game.current.queued=action;}}
          onClick={e=>{if(!e.detail)game.current.queued=action;}}><span aria-hidden="true">{symbol}</span><small>{label}</small></button>)}</div>
    </> : <div className="ride-overlay">
      <section className={intro?"ride-lobby":"ride-result"}>
        {intro && <header className="ride-cover">
          {top}
          <div className="ride-heading">
            <div className="ride-kicker">بابل تا دریاکنار</div>
            <h1>مستر <em>بایک</em></h1>
          </div>
        </header>}
        <div className="ride-copy">
          {intro ? <>
            <fieldset className="ride-choices" disabled={mode==="loading"}>
              <legend>انتخاب دوچرخه‌سوار</legend>
              <div>
                {Object.entries(riders).map(([id,name])=>
                  <label key={id} className={"ride-choice "+id}>
                    <input type="radio" name="rider" value={id} checked={character===id} onChange={()=>choose(id)}/>
                    <span aria-hidden="true">{character===id?"✓":""}</span>
                    <strong>{name}</strong>
                  </label>)}
              </div>
            </fieldset>
            <Garage bike={bike} onSelect={chooseBike} disabled={mode==="loading"}/>
            <button type="button" className="ride-help" aria-haspopup="dialog" disabled={mode==="loading"} onClick={()=>guide.current.showModal()}>
              <i className="ride-coin"/>تا {number(prizes.at(-1)[1])} تومان تخفیف <span>راهنما <Icon name="chevron" size={16}/></span>
            </button>
            <dialog ref={guide} className="ride-terms" aria-labelledby="guide-title">
              <header><h2 id="guide-title">راهنمای بازی</h2><button aria-label="بستن راهنما" onClick={()=>guide.current.close()}>×</button></header>
              <p>انگشتت را به چپ و راست بکش تا خط عوض کنی. برای پرش به بالا و برای رد شدن از زیر مانع به پایین بکش. با کلیدهای جهت‌دار هم می‌توانی بازی کنی.</p>
              <div className="ride-prizes">{prizes.map(([min,amount])=><div key={min}>
                <b>{number(min)} سکه</b><span>{number(amount)} تومان</span>
              </div>)}</div>
              <p>بعد از ورود، اولین دور با حداقل {number(prizes[0][0])} سکه در هر روز به وقت تهران جایزه می‌گیرد. کد شخصی یک‌بارمصرف با اعتبار ۲۴ ساعت برای خرید حداقل ۵۰۰ هزار تومان است و هنگام ثبت سفارش مصرف می‌شود.</p>
              <button className="ride-go" onClick={()=>guide.current.close()}>متوجه شدم</button>
            </dialog>
          </> : <>
            {top}
            <span aria-hidden="true" className="bike-result" style={{backgroundPosition:(bike%4)*100/3+"% "+(bike<4?0:100)+"%"}} />
            <div className="ride-kicker">مستر بایک با {riders[character]}</div>
            <h1>{mode==="paused"?"مکث":mode==="saving"?"ثبت نتیجه…":"پایان مسیر"}</h1>
            <div className="ride-stats">
              <div>امتیاز<strong>{number(hud.score)}</strong></div>
              <div>سکه<strong><i className="ride-coin" />{number(hud.coins)}</strong></div>
              <div>مسافت<strong>{number(hud.distance)} متر</strong></div>
            </div>
          </>}
          {result&&!signed&&<p className="ride-practice-note">این دور تمرینی بود. برای دریافت کد تخفیف، قبل از شروع دور بعد وارد شو.</p>}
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
          {mode==="paused"?<button className="ride-go" onClick={()=>{if(!muted)audio.current?.resume();setMode("running");}}>ادامهٔ بازی</button>:
          mode!=="saving"&&<>
            <div className="ride-launch">
            <button className={signed?"ride-go":"ride-go ride-practice"} disabled={!ready||mode==="loading"} onClick={begin}>
              {!ready||mode==="loading"?"در حال آماده‌سازی…":<>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 4Q5 1 8 3L21 11Q23 12 21 13L8 21Q5 23 5 20Z"/></svg>
                {(intro?"شروع بازی با ":"دوباره با ")+riders[character]}
                {!signed&&<small>تمرینی</small>}
              </>}
            </button>
            </div>
            {!signed&&<Link className="ride-login" href="/login?next=ride">ورود برای بازی با جایزه ←</Link>}
            {!intro&&<button className="ride-switch" onClick={()=>{audio.current?.stop();setResult(null);setError("");setMode("intro");}}>تغییر دوچرخه و دوچرخه‌سوار</button>}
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
