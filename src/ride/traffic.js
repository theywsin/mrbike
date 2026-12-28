import * as T from "three";
import { loft, paint } from "./geometry";

const dark=0x171b29, chrome=0xc4d2e3, white=0xfff9f0, red=0xe0191c;
const sides=[-1,1], half=Math.PI/2;

function plate(name){
  return new T.MeshBasicMaterial({map:paint(256,80,ctx=>{
    ctx.fillStyle="#151522";
    ctx.fillRect(0,0,256,80);
    ctx.strokeStyle="#ece7d9";
    ctx.lineWidth=6;
    ctx.strokeRect(2,2,252,76);
    ctx.fillStyle="#fff";
    ctx.font="bold 60px Arial";
    ctx.textAlign="center";
    ctx.fillText(name,128,56);
  })});
}

export function makeTraffic({batch,frame,box,ball,tube,cone},shadow){
  const enamel=new T.MeshPhongMaterial({shininess:35,specular:0x727384});
  const glass=new T.MeshPhongMaterial({shininess:22,specular:0x8bc4fd});
  const body=batch(loft([[.29,0,0],[.31,.86,1.76],[.46,.92,1.89],[.77,.924,1.89],
    [.86,.91,1.872],[.954,.863,1.66],[.974,.71,1.42],[.98,0,0]],.22,28),8,enamel);
  const canopy=batch(loft([[.955,.86,1.23,-.224],[1.37,.714,.888,-.266],
    [1.451,.673,.767,-.252],[1.461,0,0]],.28,24),8,glass);
  const roof=batch(loft([[1.386,.734,.893,-.25],[1.465,.714,.824,-.25],
    [1.51,.645,.735,-.26],[1.53,0,0]],.29,24),8,enamel);
  const plates=["پراید","پیکان"].map(name=>batch(new T.PlaneGeometry(),6,plate(name)));
  const lamp=batch(new T.SphereGeometry(.5,10,7),24,new T.MeshBasicMaterial());
  const hub=batch(new T.TorusGeometry(.164,.019,5,14),24);
  function car(blue){
    const color=blue?0x1265ed:0xf6ede8;
    const k=blue?1.06:.92, nose=1.89*k;
    body(color,0,0,0,1,1,k);
    canopy(0x293950,0,0,0,1,1,k);
    roof(color,0,0,0,1,1,k);
    box(blue?chrome:dark,0,.389,nose,1.89,.174,.149);
    box(dark,0,.37,nose+.08,1.79,.04,.046);
    box(dark,0,.686,nose-.006,blue?1.19:.784,.265,.05);
    for(let i=0;i<4;i++)box(blue?chrome:0x525364,0,.59+i*.06,nose+.027,blue?1.16:.75,.014,.017);
    box(chrome,0,.686,nose+.05,.097,.097,.019,0,0,.785);
    plates[Number(blue)](white,0,.379,nose+.115,.557,.166);
    box(0x273342,0,.968,.948*k,1.46,.066,.059);
    for(const side of sides){
      box(0x151c29,side*.35,1.05,.936*k,.515,.019,.018,0,0,.099);
      box(color,side*.757,1.186,.766*k,.079,.651,.081,-.743*k,0,.27*side);
      box(dark,side*.779,1.186,-.233*k,.068,.51,.099,0,0,.32*side);
      box(dark,side*.919,.54,0,.036,.059,3.271*k);
      box(chrome,side*.876,.895,0,.04,.034,2.52*k);
      for(const z of [-1.04,.037]){
        box(dark,side*.927,.808,z*k,.04,.055,.176);
        box(chrome,side*.948,.821,z*k,.011,.023,.163);
      }
      box(dark,side*.93,1.053,.62*k,.293,.059,.085);
      ball(blue?color:dark,side*1.041,1.105,.62*k,.247,.165,.167);
      const x=side*(blue?.718:.623);
      box(blue?chrome:dark,x,.686,nose-.04,blue?.302:.443,.268,.122);
      lamp(0xffedc1,x,.691,nose+.028,blue?.23:.39,.178,.065);
      box(0xff8421,side*.853,.659,nose-.012,.067,.141,.09);
      if(blue)box(dark,side*.613,.397,nose+.074,.087,.231,.093);
      for(const wheel of sides){
        const z=wheel*1.21*k;
        tube(dark,side*.846,.344,z,.694,.23,.694,0,0,half);
        tube(0x4c5565,side*.968,.344,z,.389,.038,.389,0,0,half);
        tube(chrome,side*.995,.344,z,.248,.041,.248,0,0,half);
        hub(chrome,side*.994,.344,z,1,1,1,0,half);
      }
    }
  }
  return (o,z,time)=>{
    const x=o.lane*3;
    const vehicle=o.type==="peykan"||o.type==="pride";
    shadow(white,x+.16,.018,z,vehicle?3.66:2.7,vehicle?5.95:1.75,1,-half);
    frame(x,0,z);
    if(vehicle){car(o.type==="peykan");return;}
    if(o.type==="cone"){
      box(0xaf3213,0,.052,0,.845,.104,.845);
      box(0xff6116,0,.113,0,.81,.079,.81);
      cone(0xff5113,0,.572,0,.724,.93,.724);
      for(const h of [.403,.745]){
        const w=.724*(1-.85*(h-.107)/.93);
        tube(white,0,h,0,w+.047,.131,w+.047);
      }
      return;
    }
    const high=o.type==="gate";
    const bottom=high?1.51:.214;
    for(const side of sides){
      box(0x41475a,side*1.104,bottom/2+.24,0,.134,bottom+.48,.15);
      box(0x343546,side*1.104,.053,0,.304,.106,.723);
      tube(dark,side*.953,bottom+.804,0,.136,.19,.136);
      lamp(Math.sin(time*.23)>0?0xffdc5d:0xf87814,side*.953,bottom+.961,0,.226,.255,.226);
    }
    for(const offset of [.157,.561]){
      const y=bottom+offset;
      box(white,0,y,0,2.473,.321,.215);
      for(let j=-2;j<=2;j++)box(red,j*.468,y,.117,.212,.357,.028,0,0,-.44);
      for(const side of sides)ball(0x8b8492,side*1.138,y,.119,.047,.047,.032);
    }
  };
}
