import * as T from "three";
import { hz } from "./engine.mjs";

const dark=0x1b1b2b, skin=0xd88a60, white=0xfffaf3;
const colors=[0xff3927,0x24baff,0xff9200,0x18ced1,0xc53353,0x489c44];

// Cosmetic riders stay between the playable lanes and the rails.
export function makeCyclists({batch,frame,rod,ball,box},shadow){
  const wheel=batch(new T.TorusGeometry(.322,.05,6,24),12);
  return (distance,tick)=>{
    const travel=tick*4.5/hz;
    for(let i=0;i<colors.length;i++){
      const z=T.MathUtils.euclideanModulo(distance-travel-13-i*22-10,132)-122;
      if(z>6 || z< -75)continue;
      const x=i%2?-4.12:4.12, paint=colors[i], phase=travel*1.35+i;
      shadow(white,x,.023,z,1.1,2.7,1,-Math.PI/2);
      frame(x,0,z,0,0,.026*Math.sin(phase));
      const seat=[0,.97,.16],crank=[0,.38,0],head=[0,.98,-.45];
      for(const end of [-.61,.61]){
        const hub=[0,.372,end];
        wheel(dark,...hub,1,1,1,0,Math.PI/2);
        rod(paint,hub,end>0?seat:head,.07);
        rod(dark,hub,crank,.055);
      }
      rod(paint,seat,head,.066);
      rod(paint,crank,head,.13);
      rod(dark,crank,seat,.08);
      rod(dark,head,[0,1.12,-.49],.05);
      rod(dark,[-.39,1.12,-.49],[.39,1.12,-.49],.046);
      ball(dark,0,.98,.17,.34,.1,.4);
      box(0xff1717,0,.95,.37,.14,.05,.04);
      ball(dark,0,1.1,.14,.43,.31,.38);
      ball(paint,0,1.4,-.01,.5,.68,.34,-.5);
      box(white,0,1.49,.136,.28,.05,.025,-.5);
      ball(skin,0,1.79,-.245,.27,.32,.28);
      ball(dark,0,1.89,-.24,.33,.23,.38);
      ball(paint,0,1.95,-.24,.275,.14,.34);
      for(const side of [-1,1]){
        const elbow=[side*.35,1.3,-.24],hand=[side*.34,1.12,-.49];
        rod(paint,[side*.175,1.57,-.1],elbow,.15);
        rod(skin,elbow,hand,.1);
        ball(dark,...hand,.11,.105,.13);
        const foot=[side*.145,.44+side*.155*Math.sin(phase),side*.155*Math.cos(phase)];
        const knee=[side*.18,.73+side*.13*Math.sin(phase),-.21+foot[2]*.55];
        rod(dark,[side*.125,1.1,.12],knee,.19);
        rod(skin,knee,foot,.118);
        rod(dark,crank,foot,.035);
        ball(white,...foot,.135,.12,.25);
      }
      frame(0,0,0);
    }
  };
}
