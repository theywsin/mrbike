import * as T from "three";
import { makeKit, makeLegs, tireGeometry } from "./kit";

const ink=0x191927, black=0x101020, red=0xf21a24;
const silver=0xadb4c4, white=0xfff9f0;
const finishes=[[red,red],[0x343746,red],[white,red],[white,0x21eaff],[0x1674ff,0xff9200],[red,ink],[0xa3673e,0xffdbac],[0xff7200,0xff8a00]];
const sides=[-1,1], half=Math.PI/2;

export function makeRider({batch,frame,box,ball,tube,taper,rod},shadow,scene,map) {
  const tire=batch(tireGeometry(),2,new T.MeshBasicMaterial({map,vertexColors:true}));
  const rim=batch(new T.TorusGeometry(.266,.02,6,36),6);
  const fender=batch(new T.TorusGeometry(.438,.025,8,24,1.02),2);
  const kit=makeKit(scene,map);
  const legs=makeLegs(batch,map);
  function bike(distance,paint,accent) {
    const spin=-distance/.411;
    fender(0x282731,0,.411,.685,1,1,3.55,0,half,1.15);
    fender(ink,0,.411,-.685,1,1,3.6,0,half,.92);
    for(const z of [-.685,.685]){
      tire(white,0,.411,z,1,1,1,0,half,spin);
      rim(0x485269,0,.411,z,1,1,2.1,0,half);
      for(const side of sides)rim(accent,side*.046,.411,z,1.025,1.025,.34,0,half);
      tube(ink,0,.411,z,z>0?.25:.14,.18,z>0?.25:.14,0,0,half);
      tube(silver,-.09,.411,z,.217,.015,.217,0,0,half);
      tube(ink,-.102,.411,z,.124,.021,.124,0,0,half);
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10+spin, c=Math.cos(a),s=Math.sin(a);
        rod(silver,[.04*Math.sin(j),.411,z],[0,.411+.273*c,z+.273*s],.009);
      }
    }
    const crank=[0,.41,0],head=[0,.99,-.48],seat=[0,1.02,.185];
    rod(paint,crank,seat,.094);
    rod(paint,crank,head,.176,tube,.135);
    rod(ink,[0,.465,.025],[0,.883,-.339],.168,taper,.139);
    rod(paint,[0,.875,.15],head,.082);
    rod(ink,seat,[0,.93,.16],.065);
    tube(ink,...crank,.236,.253,.236,0,0,half);
    tube(silver,.127,.41,0,.18,.018,.18,0,0,half);
    ball(ink,0,1.026,.204,.365,.122,.45);
    rod(black,head,[0,1.144,-.52],.065);
    box(ink,0,1.144,-.52,1.01,.042,.044);
    box(ink,0,1.182,-.516,.15,.07,.104,.25);
    box(0x43faff,0,1.216,-.493,.114,.013,.064,.25);
    for(const side of sides){
      const rear=[side*.114,.411,.685];
      rod(paint,rear,[side*.063,.91,.16],.046);
      rod(paint,rear,[side*.09,.41,0],.052);
      rod(black,[side*.09,.411,-.685],[side*.082,.935,-.48],.068);
      rod(accent,[side*.09,.65,-.593],[side*.08,.868,-.512],.071);
      rod(ink,[side*.497,1.144,-.52],[side*.28,1.144,-.52],.069);
      rod(black,[side*.27,1.14,-.52],[side*.14,.96,-.618],.015);
    }
    ball(black,0,.937,.36,.237,.119,.155);
    ball(paint===red?0xff1839:0x402533,0,.94,.425,.161,.06,.044);
    if(paint===red)box(0xffc7a8,0,.949,.447,.113,.012,.006);
  }
  function draw(s,phase,character,finish){
    const sina=character==="sina";
    const [paint,accent]=finishes[finish] ?? finishes[sina?1:0];
    const gear=legs[character];
    const direction=sina?-1:1;
    // Electric assist raises road speed without forcing an unrealistic cadence.
    const a=phase.distance*.5+direction*Math.PI/2, crouch=phase.crouch;
    const x=phase.x*3, jump=phase.y;
    const yaw=-direction*.041-.28*phase.turn+.018*Math.sin(a);
    const lean=-.19*phase.turn+.033*Math.cos(a);
    const tilt=jump*(s.jump-11)*.016;
    const bob=.013*Math.sin(2*a);
    shadow(0xffffff,x+.14,.023,.08,1.54+jump,.1+3.1+jump,1,-half);
    shadow(0xffffff,x,.024,.52,.52,1.49,1,-half);
    frame(x,jump+.012,0,tilt,yaw,lean);
    bike(phase.distance,paint,accent);
    const hipY=1.13+bob-.057*crouch;
    kit.pose(character,x,jump,hipY,tilt,yaw,lean,crouch,bob);
    for(const side of sides){
      const p=a+(side<0?Math.PI:0);
      const foot=[side*.238,.493+.172*Math.sin(p),.015+.172*Math.cos(p)];
      const ankle=[foot[0],foot[1]+.045,foot[2]+.062];
      const thigh=[side*.145,hipY-.019,.142];
      // Solve the knee in the sagittal plane, keeping both leg lengths constant.
      const dy=thigh[1]-ankle[1], dz=thigh[2]-ankle[2];
      const length=Math.hypot(dy,dz);
      const femur=.455, tibia=.396;
      const along=(length*length+tibia*tibia-femur*femur)/(2*length);
      const bend=Math.sqrt(Math.max(0,tibia*tibia-along*along));
      const knee=[side*.258,ankle[1]+(dy*along+dz*bend)/length,ankle[2]+(dz*along-dy*bend)/length];
      const hem=knee.map((v,i)=>v*.92+thigh[i]*.08);
      rod(0xe38d56,thigh,knee,.15,taper);
      rod(white,hem,thigh,1,gear.shorts[side<0?0:1]);
      ball(0xc17246,...knee,.154,.183,.154);
      rod(white,ankle,knee,1,gear.shin);
      const [fx,fy,fz]=foot;
      rod(ink,[fx*.78,.41,0],[fx*.78,fy-.08,fz-.015],.039);
      box(black,fx,fy-.094,fz,.186,.035,.134);
      gear.shoe(white,fx,fy,fz,1,1,1,-.12*Math.sin(p));
      ball(black,fx,fy-.075,fz,.17,.018,.331);
      ball(0xb76742,side*.389,1.148,-.518,.119,.099,.113);
      const wrist=[side*.391,1.16,-.475];
      if(!sina||side<0)rod(sina?black:0xe9a33c,wrist,[side*.398,1.176,-.439],.143);
    }
  }
  return {draw,dispose:kit.dispose};
}
