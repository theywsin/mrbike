import { makeCyclists } from "./cyclists";
import * as T from "three";
import { shapes,shadowMaterial } from "./geometry";
import { makeRider } from "./rider";
import { makeCoast } from "./coast";
import { makeTraffic } from "./traffic";

function makeCoins({batch,tube}){
  let ready=false;
  const map=new T.TextureLoader().load("/ride/items-transparent.png",()=>{ready=true;});
  map.colorSpace=T.SRGBColorSpace;
  map.repeat.set(134/1536,141/1024);
  map.offset.set(427/1536,1-942/1024);
  const disc=batch(new T.CircleGeometry(.376,24),12,new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  return (x,z,phase)=>{
    const angle=Math.sin(phase)*1.12,y=.989+.083*Math.cos(phase);
    tube(0xffae0b,x,y,z,.806,.133,.806,Math.PI/2,0,-angle);
    if(ready)disc(0xffffff,x+.071*Math.sin(angle),y,z+.071*Math.cos(angle),1,1,1,0,angle);
  };
}

export async function makeScene(canvas){
  const map=await new T.TextureLoader().loadAsync("/ride/coastal-riders.png");
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,110);
  scene.fog=new T.Fog(0xcbe4f9,30,81);
  const sun=new T.DirectionalLight(0xffefcf,2.38);
  sun.position.set(-6,9,4);
  const fill=new T.DirectionalLight(0xb3d9ff,1.22);
  fill.position.set(1,3,-6);
  scene.add(sun,fill,new T.HemisphereLight(0xfffbff,0xd1bac8,1.72));

  const shadows=shadowMaterial();
  const coast=makeCoast(scene,shadows);
  const parts=shapes(scene,new T.MeshPhongMaterial({shininess:16,specular:0x242028}),true);
  const shadow=parts.batch(new T.PlaneGeometry(),26,shadows);
  const cyclists=makeCyclists(parts,shadow);
  const rider=makeRider(parts,shadow,scene,map),traffic=makeTraffic(parts,shadow),coin=makeCoins(parts);
  let w=0,h=0,quality=1,frames=0,windowStart=0;
  const phase={};
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const density=Math.min(1.45,devicePixelRatio,Math.sqrt(1180000/(w*h)))*quality;
    renderer.setSize(Math.round(w*density),Math.round(h*density),false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  function draw(state,previous=state,alpha=1,now=0,character="nima",bike){
    if(!w||!h)resize();
    if(!w||!h)return;
    // Adjust fill rate gradually. Never change the clock used to validate rewards.
    if(!windowStart||now-windowStart>2500){windowStart=now;frames=0;}
    frames++;
    if(now-windowStart>1500){
      const fps=1000*frames/(now-windowStart);
      const next=fps<43?Math.max(.66,quality-.17):fps>55?Math.min(1,quality+.085):quality;
      if(next!==quality){quality=next;resize();}
      windowStart=now;frames=0;
    }
    const mix=T.MathUtils.lerp;
    phase.distance=mix(previous.distance,state.distance,alpha);
    phase.x=mix(previous.x,state.x,alpha);
    phase.y=mix(previous.y,state.y,alpha);
    phase.turn=mix(previous.lane-previous.x,state.lane-state.x,alpha);
    const slide=mix(previous.slide,state.slide,alpha);
    phase.crouch=state.slide===24?alpha/3:Math.max(0,Math.min(1,(25-slide)/3,slide/4));
    const back=Math.max(4.54,2.77/camera.aspect);
    camera.position.set(phase.x*2.39+(character==="sina"?-.51:.51)*(1-Math.abs(phase.x)),back*.488+.24*phase.y,back);
    camera.rotation.x=-.236;
    coast(phase.distance,back);
    parts.reset();
    const tick=state.tick-1+alpha;
    cyclists(phase.distance,tick);
    for(const o of state.objects){
      const z=phase.distance-o.z;
      if(z>3||z< -82||o.taken)continue;
      if(o.type==="coin")coin(3*o.lane,z,tick*.112+o.z);
      else {traffic(o,z,tick);parts.frame(0,0,0);}
    }
    rider.draw(state,phase,character,bike);
    parts.flush();
    renderer.render(scene,camera);
  }
  return {draw,warmup(state){
    // Compile the actual materials before starting the physics clock.
    w=128;h=192;
    renderer.setSize(w,h,false);
    draw(state);
    resize();
  },dispose(){
    observer.disconnect();
    rider.dispose();
    const resources=new Set();
    scene.traverse(obj=>{
      if(!obj.isMesh)return;
      if(obj.isInstancedMesh)obj.dispose();
      resources.add(obj.geometry);
      resources.add(obj.material);
      if(obj.material.map)resources.add(obj.material.map);
    });
    resources.forEach(item=>item.dispose());
    renderer.dispose();
  }};
}
