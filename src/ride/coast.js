import * as T from "three";
import { shapes,paint } from "./geometry";

const half=Math.PI/2, white=0xfff6e5, iron=0x516179, red=0xee181d;
const sides=[-1,1], period=60;

// A tiled road surface with aggregate, wheel wear, edge falloff and lane paint.
function surface(scene){
  let seed=361;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const map=paint(512,1024,(ctx,w,h)=>{
    const data=ctx.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const x=i%w*9.6/w-4.8, y=Math.floor(i/w);
      const wear=Math.sin(x*Math.PI/1.5)**4;
      const base=95-9*wear-29*(Math.abs(x)/4.8)**8+(noise()-.5)*38+2*Math.cos(x*16+y*.006);
      data.data.set([base,base-1,base+12,255],4*i);
    }
    ctx.putImageData(data,0,0);
    for(const side of sides){
      ctx.fillStyle="#ffbe30";
      ctx.fillRect(w/2+side*239-4,0,8,h);
      ctx.fillStyle="#fff7e7";
      for(let j=0;j<3;j++)ctx.fillRect(w/2+side*80-3,h*j/3,6,h*.16);
    }
    const shade=ctx.createLinearGradient(0,0,512,0);
    shade.addColorStop(0,"#17173980");shade.addColorStop(.21,"#16162e00");
    ctx.fillStyle=shade;ctx.fillRect(0,0,512,1024);
    for(let i=0;i<4;i++){
      ctx.fillStyle="#20213938";
      ctx.beginPath();ctx.moveTo(0,85+i*271);ctx.lineTo(115,142+i*271);
      ctx.lineTo(115,149+i*271);ctx.lineTo(0,92+i*271);ctx.fill();
    }
  });
  map.wrapT=T.RepeatWrapping;
  map.repeat.y=6;
  map.anisotropy=4;
  const road=new T.Mesh(new T.PlaneGeometry(9.6,108),new T.MeshBasicMaterial({map}));
  road.position.z=-40;road.rotation.x=-half;
  scene.add(road);
  return distance=>{map.offset.y=(distance%18)/18;};
}

function leafGeometry(){
  const p=[],indices=[],colors=[];
  for(let i=0;i<=12;i++){
    const t=i/12, width=.33*Math.sin(t*Math.PI)**.62;
    for(const j of [-1,0,1]){
      const light=(j===0?1:.8)*(.67+.33*t);
      const length=t*2.35-(j&&i%2?.09:0);
      p.push(width*j,1.96*t-2.45*t*t-Math.abs(j)*.134,length);
      colors.push(light,light,light);
    }
    if(i)for(const k of [3*i,3*i+1])indices.push(k-3,k,k+1,k-3,k+1,k-2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(p,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function signs(group){
  const map=paint(1024,512,ctx=>{
    ctx.textAlign="center";ctx.direction="rtl";
    ctx.fillStyle="#095643";ctx.fillRect(0,0,768,256);
    ctx.strokeStyle="#f1fbff";ctx.lineWidth=7;
    ctx.strokeRect(10,10,748,236);
    ctx.fillStyle="white";ctx.font="bold 85px Arial";
    ctx.fillText("بابلسر",424,104);ctx.fillText("به سمت بابل",427,212);
    ctx.fillText("↑",105,105);ctx.fillText("↑",105,210);
    ctx.fillStyle="#d91818";ctx.fillRect(768,0,256,512);
    ctx.fillStyle="white";ctx.font="bold 78px Arial";
    ctx.fillText("مستر",894,147);ctx.fillText("بایک",894,242);
    ctx.beginPath();ctx.moveTo(943,285);ctx.lineTo(836,381);ctx.lineTo(893,373);
    ctx.lineTo(848,465);ctx.lineTo(967,344);ctx.lineTo(905,350);ctx.fill();
    for(let i=0;i<3;i++){
      ctx.fillStyle=i%2?"#925127":"#a66233";ctx.fillRect(0,256+i*86,768,86);
      ctx.fillStyle="#703817";ctx.fillRect(0,256+i*86,768,4);
    }
    ctx.font="bold 118px Arial";ctx.fillStyle="#fff0d7";
    ctx.fillText("دریاکنار",380,405);
    ctx.strokeStyle="#44c8ff";ctx.lineWidth=17;
    ctx.beginPath();ctx.moveTo(170,456);ctx.bezierCurveTo(300,392,457,505,584,445);ctx.stroke();
  });

  const data={position:[],uv:[],index:[]};
  function sign(x,y,z,w,h,kind){
    const base=data.position.length/3;
    const [u,v,du,dv]=[[.002,.504,.745,.492],[.002,.004,.745,.492],[.754,.003,.242,.994]][kind];
    data.position.push(x-w/2,y-h/2,z,x+w/2,y-h/2,z,x+w/2,y+h/2,z,x-w/2,y+h/2,z);
    data.uv.push(u,v,u+du,v,u+du,v+dv,u,v+dv);
    data.index.push(base,base+1,base+2,base,base+2,base+3);
  }
  sign(-3.15,5.25,-29,4.45,1.8,0);
  sign(6.71,2.49,-21,3.51,1.39,1);
  for(let i=0;i<4;i++)sign((i%2?1:-1)*5.034,3.53,-6.9-i*15,.884,1.85,2);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(data.position,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(data.uv,2));
  g.setIndex(data.index);
  group.add(new T.Mesh(g,new T.MeshBasicMaterial({map})));
}

// Keep static buffers on the GPU. Sort a copy at each end of the road so we
// can draw a prefix of each batch without submitting geometry behind the camera.
function clipSegment(group,nearEnd){
  const ranges=[];
  for(const mesh of group.children){
    if(!mesh.isInstancedMesh||!mesh.count)continue;
    mesh.computeBoundingSphere();
    const positions=mesh.instanceMatrix.array;
    const offsets=Array.from({length:mesh.count},(_,i)=>i);
    const depth=i=>positions[16*i+14]*(nearEnd?1:-1);
    offsets.sort((a,b)=>depth(a)-depth(b));
    const depths=offsets.map(depth);
    const margin=mesh.geometry.type==="BoxGeometry"?31:5;
    for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
      const source=attribute.array.slice(),stride=attribute.itemSize;
      for(let j=0;j<mesh.count;j++){
        const start=offsets[j]*stride;
        attribute.array.set(source.subarray(start,start+stride),j*stride);
      }
    }
    ranges.push({mesh,depths,margin});
  }
  return (z,back)=>{
    group.position.z=z;
    group.visible=z-period<back+2 && z>-84;
    if(!group.visible)return;
    for(const {mesh,depths,margin} of ranges){
      const limit=(nearEnd?back-z:z+81)+margin;
      let count=mesh.count;
      while(count>0 && depths[count-1]>limit)count--;
      while(count<depths.length && depths[count]<=limit)count++;
      mesh.count=count;
      mesh.visible=count>0;
    }
  };
}

export function makeCoast(scene,shadowMat){
  const road=surface(scene);
  const tile=new T.Group();
  const parts=shapes(tile,new T.MeshLambertMaterial());
  const {box,ball,tube,taper,cone,rod,batch}=parts;
  const shade=batch(new T.PlaneGeometry(),50,shadowMat);
  const cluster=new T.IcosahedronGeometry(.5,1);
  const position=cluster.getAttribute("position");
  const colors=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    const k=1+.088*Math.sin(x*19+y*23+z*13);
    position.setXYZ(i,x*k,y*k,z*k);
    const value=.76+y*.55+.136*Math.sin(Math.floor(i/3)*12);
    colors.push(value,value,.8*value);
  }
  cluster.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  const foliage=batch(cluster,132,new T.MeshLambertMaterial({vertexColors:true}));
  const petals=batch(new T.IcosahedronGeometry(.5,0),624);
  const leaf=batch(leafGeometry(),88,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const sails=new T.BufferGeometry();
  sails.setAttribute("position",new T.Float32BufferAttribute([0,0,0,2.2,0,0,0,4.7,0],3));
  const sail=batch(sails,8,new T.MeshBasicMaterial({side:T.DoubleSide}));
  signs(tile);
  const panel=new T.PlaneGeometry(4.65,1.67);
  const ads=[
    ["فروشگاه مستر بایک","مازندران، بابلسر، جنب دریاکنار","#c51b22"],
    ["فالو کنید","@mrbikebbl","#9b2078"],
    ["مستر بایک","دوچرخه و تجهیزات","#192438"],
  ].map(([title,line,color],i)=>new T.MeshBasicMaterial({map:paint(768,276,ctx=>{
    ctx.fillStyle=color;ctx.fillRect(0,0,768,276);
    ctx.fillStyle="#101521";ctx.fillRect(0,133,768,143);
    ctx.fillStyle="white";ctx.textAlign="center";ctx.direction="rtl";
    ctx.font="bold 80px Vazirmatn, Arial";ctx.fillText(title,384,96,722);
    if(i===1)ctx.direction="ltr";
    ctx.font=i===1?"bold 94px Arial":"bold 58px Vazirmatn, Arial";
    ctx.fillText(line,384,224,724);
    ctx.fillStyle="#ff4437";ctx.fillRect(0,267,768,9);
  })}));
  for(const [side,z,index] of [[1,-12,0],[-1,-23,1],[1,-34,2],[-1,-46,0],[1,-57,1]]){
    const board=new T.Mesh(panel,ads[index]);
    board.position.set(side*5.94,3.2,z);
    board.rotation.y=-side*.33;
    tile.add(board);
    box(iron,side*5.94,1.55,z-.12,.17,3.3,.17);
  }
  box(iron,-5.24,2.62,-29.1,.143,5.24,.15);
  for(const x of [5.51,7.88])box(0x753f24,x,1.27,-21.12,.148,2.53,.152);
  box(0xe4c198,8.35,-.197,-30,7.3,.24,60);
  box(0x20acde,48,-.226,-30,73,.24,60);
  box(0xacc17c,-11,-.21,-30,13,.4,60);
  box(0xe3c6b7,-7.41,.016,-30,4.8,.12,60);
  for(const side of sides){
    const x=side*4.85;
    for(let j=0;j<60;j++){
      box(j%2?0x262638:0xffae0b,x,.112,-.5-j,.38,.224,1);
      if(!(j%3))box(iron,x,.411,-j,.13,.61,.112);
    }
    for(const y of [.46,.62])box(0xa6b7c8,x,y,-30,.177,.104,60);
    box(0xe2e6ee,x,.7,-30,.173,.066,60);
  }
  for(let i=0;i<4;i++){
    const side=i%2?1:-1,z=-7-i*15,x=side*5.56;
    tube(iron,x,3.02,z,.165,6.04,.165);
    tube(0x3c4658,x,.566,z,.29,1.12,.29);
    rod(iron,[x,6,z],[x-side*.36,6.54,z],.157);
    rod(iron,[x-side*.36,6.54,z],[x-side*1.63,6.84,z],.123);
    ball(iron,x-side*1.75,6.837,z,1.17,.23,.521,0,0,-side*.1);
    ball(0xffcd42,x-side*1.78,6.739,z,.921,.135,.38);
    box(iron,x-side*.55,4.5,z,1.25,.067,.067);
  }
  for(let i=0;i<6;i++){
    const z=-5-i*10,h=6+(i*7%5)*1.22;
    box([0xffce9e,0xffddb5,0xf3b599][i%3],-13.33,h/2,z,7.88,h,8.9);
    box(0xb55237,-13.33,h,z,8.41,.33,9.42);
    for(let j=0;j<Math.floor(h/2.5);j++){
      const y=1.61+j*2.58;
      for(const w of [-2.7,0,2.7]){
        box(0x40668a,-9.36,y,z+w,.12,1.67,1.77);
        box(0xd0e0e5,-9.29,y,z+w,.083,1.72,.083);
      }
      box(0xffead2,-9.06,y-.855,z,.99,.16,8.76);
      box(0x653d35,-8.59,y-.36,z,.085,.081,8.76);
      box(0x8c939a,-8.59,y-.61,z,.064,.413,8.76);
    }
    const px=6.9+(i%2)*1.8,pz=z+1;
    const top=5.1+(i%3)*.51;
    rod(0x895737,[px,0,pz],[px+.61,top,pz],.34,taper);
    for(let j=0;j<6;j++)tube(0x66442b,px+.61*j/6,top*j/6,pz,.337-j*.009,.091,.337,0,0,-.116);
    for(let j=0;j<11;j++){
      leaf([0x529f1e,0x82bd22,0x329525][j%3],px+.61,top,pz,1,1,1,j<7?.113:-.566,j*2.399);
    }
    shade(white,px,.009,pz,4,3,1,-half);
    tube(0x835136,-7,1.84,z,.47,3.68,.47);
    for(let j=0;j<11;j++){
      const a=j*2.399;
      foliage([0x387c16,0x549713,0x7bb919,0x8dbf20][j%4],-7+1.07*Math.sin(a),3.17+j*.184,z+Math.cos(a),
        2.66,2.6,2.58,0,a);
    }
    shade(white,-6.17,.093,z,5.7,6,1,-half);
    for(let j=0;j<8;j++){
      const pos=z-4.35+j*1.24;
      foliage(j%2?0x539322:0x438528,-5.97,.475,pos,1.43,1.27,1.52);
      for(let k=0;k<8;k++){
        const color=[0xe94777,0xffddd2,0xd78de5,0xffad29][(i+j)%4];
        petals(k%4?color:0xffd0ac,-5.61+.28*Math.cos(k*2),.984+.126*Math.sin(j+k),pos+.49*Math.sin(k*2),.173,.194,.164,0,k);
      }
    }
    shade(white,10.48,.004,z-3,4,2.41,1,-half);
    tube(white,10,1,z-3,.095,2.27,.095);
    cone(i%2?red:0xff8726,10,2,z-3,3.47,.711,3.47);
    cone(white,10,2.161,z-3,2.146,.465,2.146);
    for(let j=0;j<7;j++){
      const sx=12.1+(j*4+i)%13;
      box(j<2?0xfefefa:0x8de4fa,sx,-.086,z+Math.cos(j*2.4)*4,1.76,.026,.153);
    }
    if(i%2){
      const boat=16+i*1.83;
      ball(white,boat,.26,z,4.6,.817,1.156);
      tube(iron,boat,2.85,z,.062,5.56,.062);
      sail(white,boat+.05,.974,z);
      sail(i===3?red:0xffcb37,boat-.05,.974,z,.81,.77,1,0,Math.PI);
    }
  }
  parts.flush();
  const segments=[tile,tile.clone(),tile.clone()];
  scene.add(...segments);
  const trimFront=clipSegment(segments[0],true);
  const trimRear=clipSegment(segments[2],false);
  return (distance,back)=>{
    road(distance);
    const start=(distance+32)%period-32;
    trimFront(start+period,back);
    segments[1].position.z=start;
    trimRear(start-period,back);
  };
}
