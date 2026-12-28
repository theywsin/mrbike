import * as T from "three";
import { loft } from "./geometry";

const ink=0x191927, black=0x101020, red=0xf21a24, darkRed=0x9b0a1a;
const skin=0xe0905c, silver=0xadb4c4, white=0xfff9f0;
const sides=[-1,1], half=Math.PI/2;

export function makeRider({batch,frame,box,ball,tube,taper,rod},shadow) {
  const tire=batch(new T.TorusGeometry(.343,.068,10,40),2);
  const rim=batch(new T.TorusGeometry(.278,.021,6,36),6);
  const shirt=batch(loft([
    [0,0,0],[.01,.248,.179],[.065,.24,.19],[.11,.225,.165],
    [.23,.227,.17],[.4,.267,.191],[.53,.301,.175],[.59,.275,.15],
    [.64,.139,.118],[.65,.105,.106],[.65,0,0],
  ]),1);
  const bolt=new T.Shape();
  bolt.moveTo(.09,.52);bolt.lineTo(-.01,.52);bolt.lineTo(-.106,.371);
  bolt.lineTo(-.026,.371);bolt.lineTo(-.08,.24);bolt.lineTo(.103,.416);
  bolt.lineTo(.016,.416);bolt.closePath();
  const logo=batch(new T.ShapeGeometry(bolt),1,new T.MeshBasicMaterial({side:T.DoubleSide}));
  function bike(distance,paint) {
    const spin=-distance/.411;
    for(const z of [-.685,.685]){
      tire(black,0,.411,z,1,1,1,0,half);
      rim(0x485269,0,.411,z,1,1,2.1,0,half);
      for(const side of sides)rim(paint,side*.046,.411,z,1.025,1.025,.34,0,half);
      tube(ink,0,.411,z,z>0?.25:.14,.18,z>0?.25:.14,0,0,half);
      tube(silver,-.09,.411,z,.217,.015,.217,0,0,half);
      tube(ink,-.102,.411,z,.124,.021,.124,0,0,half);
      for(let j=0;j<24;j++){
        const a=j*Math.PI/12+spin, c=Math.cos(a),s=Math.sin(a);
        box(0x262633,0,.411+.407*c,z+.407*s,.09,.013,.031,a,0,(j%2?1:-1)*.08);
        if(j%2===0)rod(silver,[.04*Math.sin(j),.411,z],[0,.411+.273*c,z+.273*s],.009);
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
    box(ink,0,1.144,-.52,.88,.042,.044);
    box(ink,0,1.182,-.516,.15,.07,.104,.25);
    box(0x43faff,0,1.216,-.493,.114,.013,.064,.25);
    for(const side of sides){
      const rear=[side*.114,.411,.685];
      rod(paint,rear,[side*.063,.91,.16],.046);
      rod(paint,rear,[side*.09,.41,0],.052);
      rod(black,[side*.09,.411,-.685],[side*.082,.935,-.48],.068);
      rod(silver,[side*.09,.65,-.593],[side*.08,.868,-.512],.071);
      rod(ink,[side*.42,1.144,-.52],[side*.28,1.144,-.52],.069);
      rod(black,[side*.27,1.14,-.52],[side*.14,.96,-.618],.015);
    }
    box(black,0,.937,.36,.19,.12,.099);
    box(0xff1839,0,.94,.415,.16,.063,.023);
    box(0xffc7a8,0,.952,.429,.128,.014,.006);
  }
  const origin=new T.Vector3(), rotation=new T.Euler();
  return (s,phase,character)=>{
    const sina=character==="sina";
    const paint=sina?silver:red;
    const jersey=sina?0x292733:red;
    const seam=sina?black:darkRed;
    const a=phase.distance*1.04, crouch=phase.crouch;
    const x=phase.x*3, jump=phase.y;
    const yaw=-.19-.32*phase.turn+.036*Math.sin(a);
    const lean=-.19*phase.turn+.033*Math.cos(a);
    const tilt=jump*(s.jump-11)*.016;
    const bob=.013*Math.sin(2*a);
    shadow(0xffffff,x+.14,.023,.08,1.54+jump,.1+3.1+jump,1,-half);
    shadow(0xffffff,x,.024,.52,.52,1.49,1,-half);
    frame(x,jump+.012,0,tilt,yaw,lean);
    bike(phase.distance,paint);
    const hipY=1.13+bob-.057*crouch;
    const pitch=-.55-.86*crouch;
    const neckY=hipY+.6*Math.cos(pitch), neckZ=.19+.6*Math.sin(pitch);
    ball(ink,0,hipY,.2,.532,.355,.454);
    for(const side of sides){
      const p=a+(side<0?Math.PI:0);
      const foot=[side*.183,.47+.171*Math.sin(p),-.054+.171*Math.cos(p)];
      const knee=[side*.243,.79+.116*Math.sin(p),-.222-.084*Math.sin(p)+.082*Math.cos(p)];
      const thigh=[side*.134,hipY,.19];
      rod(skin,thigh,knee,.206,taper);
      const hem=knee.map((v,i)=>v*.81+thigh[i]*.19);
      rod(ink,thigh,hem,.275,taper);
      ball(ink,...hem,.212,.151,.188);
      rod(paint,[side*.255,hipY,.216],[side*.332,hem[1],hem[2]],.036);
      ball(skin,...knee,.167,.178,.174);
      rod(skin,knee,foot,.136,taper);
      const calf=knee.map((v,i)=>v*.61+foot[i]*.39);
      ball(skin,...calf,.149,.22,.141);
      rod(white,foot,calf,.135,tube);
      rod(seam,calf,calf.map((v,i)=>v*.9+foot[i]*.1),.138);
      const [fx,fy,fz]=foot;
      rod(ink,[fx*.78,.41,0],[fx*.78,fy-.06,fz+.05],.039);
      box(black,fx,fy-.075,fz,.18,.042,.098);
      ball(white,fx,fy,fz,.174,.149,.326);
      ball(sina?black:red,fx,fy-.042,fz,.18,.076,.336);
      box(sina?black:red,fx,fy+.006,fz+.145,.085,.081,.021);
      const arm=[side*.263,neckY-.045,neckZ+.024];
      const elbow=[side*.432,1.315-.36*crouch,-.165-.19*crouch];
      const hand=[side*.367,1.148,-.518];
      rod(skin,arm,elbow,.151,taper);
      ball(skin,...elbow,.139,.145,.148);
      rod(skin,elbow,hand,.135,taper);
      ball(ink,...hand,.116,.115,.134);
      const cuff=arm.map((v,i)=>v*.39+elbow[i]*.61);
      ball(jersey,...arm,.236,.234,.26);
      rod(jersey,arm,cuff,.238,taper);
      rod(seam,cuff,cuff.map((v,i)=>v*.94+elbow[i]*.06),.184);
      if(side<0)rod(sina?ink:0xf8bd4e,hand,hand.map((v,i)=>v*.74+elbow[i]*.26),.125);
    }
    // Rotate the upper body about the hips, keeping hands on the grips.
    origin.set(0,hipY,.19).applyEuler(rotation.set(tilt,yaw,lean,"YXZ"));
    frame(x+origin.x,jump+.012+origin.y,origin.z,tilt+pitch,yaw,lean);
    shirt(jersey,0,0,0);
    logo(white,0,0,.196);
    tube(seam,0,.644,0,.276,.028,.261);
    tube(skin,0,.728,0,.212,.157,.21);
    if(!sina)tube(0xf8bd4e,0,.682,0,.224,.014,.221);
    ball(skin,0,.88,.047,.372,.444,.37);
    for(const side of sides)ball(skin,side*.181,.862,.06,.062,.105,.062);
    ball(0x35262a,0,.906,.098,.378,.359,.391);
    ball(0x261d25,0,.957,.093,.407,.371,.416);
    // Graduated curls around the crown and a short taper at the nape.
    const curls=sina?38:19;
    for(let i=0;i<curls;i++){
      const t=i*2.4, r=.155*Math.sqrt(i/curls);
      ball(i%3?0x271d25:0x38252a,r*Math.cos(t),(sina?1.154:1.101)-r*.44,.083+r*Math.sin(t),.13,sina?.158:.106,.139,t,0,t);
    }
  };
}
