import * as T from "three";

// These UV landmarks refer to the unmodified 1536 × 1024 rear-view artwork.
// Each pair spans the left and right edge of a cross section (in source pixels).
const heads = {
  nima:[[197,508,522],[201,496,534],[209,482,546],[220,476,553],[232,475,554],
    [249,477,549],[253,470,550],[266,470,548],[276,475,545],[283,485,542],[297,489,534]],
  sina:[[203,1033,1046],[207,1018,1057],[215,1009,1069],[227,1000,1076],[238,999,1079],
    [255,1003,1075],[261,1001,1082],[272,1003,1082],[281,1006,1077],[290,1010,1070],[301,1019,1063]],
};
const jerseys = {
  nima:[[282,483,522],[286,467,533],[292,444,537],[303,405,558],[317,390,581],
    [345,388,580],[374,392,570],[403,398,556],[436,394,544],[448,388,541],
    [460,386,541],[472,382,544],[482,379,545],[488,380,545],[499,391,528]],
  sina:[[291,1034,1064],[294,1016,1075],[300,1009,1091],[310,982,1128],[325,960,1149],
    [350,965,1156],[380,978,1153],[409,995,1148],[439,1006,1151],[451,1009,1153],
    [461,1008,1155],[471,1007,1161],[482,1006,1163],[489,1008,1164],[500,1017,1159]],
};
const sleeves = {
  nima:[
    [[308,403,417],[319,384,411],[334,371,404],[350,364,402],[368,351,398],
      [379,349,395],[396,342,391],[413,335,385],[429,330,372],[439,330,376],
      [448,335,377],[458,345,378],[465,354,378],[472,362,376],[476,370,374]],
    [[314,569,584],[326,568,596],[341,567,607],[358,566,614],[376,566,623],
      [391,574,628],[407,585,633],[420,594,643],[433,604,646],[446,608,648],
      [457,610,646],[466,609,645],[476,606,645],[484,606,639],[492,613,634]],
  ],
  sina:[
    [[324,957,971],[333,949,973],[343,942,976],[362,936,975],[381,929,977],
      [395,919,976],[411,915,967],[424,904,954],[439,900,943],[450,899,942],
      [461,901,942],[471,895,938],[480,890,936],[491,902,936],[497,903,929]],
    [[316,1138,1153],[327,1132,1166],[342,1136,1174],[358,1138,1182],[378,1141,1192],
      [392,1150,1198],[407,1155,1202],[421,1164,1207],[436,1178,1213],[447,1181,1214],
      [456,1178,1205],[466,1170,1196],[475,1168,1185],[481,1168,1180],[485,1170,1177]],
  ],
};

// A ring is [height, centre X, centre Z, half width, half depth, UV span,
// upper body weight, elbow weight]. The hidden half reuses the visible fabric.
function surface(rings, skinned=false){
  const pos=[],uv=[],indices=[],weights=[],bones=[],colors=[];
  const count=32;
  // Close the ends so knees, shoe collars and sleeve openings remain solid
  // even when a pedal is at the top and the camera looks into a section.
  const cap=ring=>ring.map((value,i)=>i===3||i===4 ? 0 : value);
  const closed=[cap(rings[0]),...rings,cap(rings.at(-1))];
  closed.forEach(([y,x,z,w,d,[v,l,r],upper=0,elbow=0],j)=>{
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count;
      const u=Math.sin(a), back=Math.cos(a);
      const side=Math.sign(u)*Math.abs(u)**.87;
      const depth=d*Math.sign(back)*Math.abs(back)**.87;
      pos.push(x+w*side,y+(skinned ? .145 : 0)*depth,z+depth);
      uv.push(((l+r)+(r-l)*side*.944)/3072,1-v/1024);
      const light=.95+.05*back;
      colors.push(light,light,light);
      if(skinned){
        bones.push(0,1,2,0);
        weights.push(1-upper-elbow,upper,elbow,0);
      }
      if(j){
        const p=j*count+i,q=j*count+(i+1)%count;
        indices.push(p,q,p-count,q,q-count,p-count);
      }
    }
  });
  const g=new T.BufferGeometry();
  for(const [name,values,n] of [["position",pos,3],["uv",uv,2],["color",colors,3]]){
    g.setAttribute(name,new T.Float32BufferAttribute(values,n));
  }
  if(skinned){
    g.setAttribute("skinIndex",new T.Uint16BufferAttribute(bones,4));
    g.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
  }
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function upperBody(id,material){
  const sina=id==="sina", sign=sina?-1:1;
  const geometry=[];
  function add(rows){
    geometry.push(surface(rows,true));
  }
  const cranium=[.027,.058,.094,.113,.124,.121,.113,.098,.091,.081,.078];
  add(heads[id].map((span,i)=>{
    const t=[0,.04,.12,.24,.37,.53,.6,.72,.81,.9,1][i];
    return [.881-t*.31,sign*(.035-t*.014),-.361+.107*t,
      (span[2]-span[1])*.00144,cranium[i],span,1];
  }));
  const backDepth=[.101,.115,.134,.151,.174,.188,.18,.17,.16,.17,.169,.187,.18,.182,.153];
  add(jerseys[id].map((span,i)=>{
    const t=(span[0]-jerseys[id][0][0])/(sina?209:217);
    return [.64-t*.623,sign*(1-t)*.026,-.289+.302*t,
      (span[2]-span[1])*.001395,backDepth[i],span,1];
  }));
  // The sleeve follows the torso, the forearm bends towards a fixed grip.
  const height=[.565,.533,.495,.455,.412,.38,.344,.307,.27,.227,.166,.117,.059,.016,-.028];
  const offset=[.241,.265,.29,.308,.32,.334,.354,.382,.411,.421,.416,.402,.391,.388,.387];
  const reach=[-.235,-.22,-.194,-.163,-.14,-.126,-.128,-.145,-.169,-.208,-.263,-.374,-.529,-.63,-.69];
  const radius=[.047,.082,.096,.11,.105,.093,.092,.084,.085,.088,.088,.081,.075,.062,.047];
  const upper=[1,1,1,1,.97,.85,.66,.42,.18,0,0,0,0,0,0];
  const elbow=[0,0,0,0,.03,.15,.34,.58,.82,1,.88,.65,.29,.05,0];
  for(const [k,arm] of sleeves[id].entries()){
    const side=k?1:-1;
    add(arm.map((span,i)=>[height[i],side*offset[i]+sign*.017*upper[i],reach[i],
      radius[i],radius[i]*(i>9?1.38:1.04),span,upper[i],elbow[i]]));
  }
  const hips=sina?[[496,1012,1159],[503,1006,1162],[527,1003,1164],[549,996,1165],[560,1026,1146]]:
    [[496,388,531],[501,381,536],[526,379,545],[545,377,556],[555,399,524]];
  add(hips.map((span,i)=>[.035-i*.048,0,.009,[.215,.24,.25,.246,.174][i],
    [.163,.184,.198,.177,.125][i],span]));

  const group=new T.Group();
  const base=new T.Bone(),spine=new T.Bone(),elbows=new T.Bone();
  group.add(base);base.add(spine,elbows);
  const skeleton=new T.Skeleton([base,spine,elbows]);
  for(const geo of geometry){
    const mesh=new T.SkinnedMesh(geo,material);
    mesh.frustumCulled=false;
    mesh.bind(skeleton,new T.Matrix4());
    group.add(mesh);
  }
  return {group,skeleton,pose(crouch,bob){
    spine.rotation.x=-.89*crouch;
    elbows.position.set(0,-.355*crouch-bob*.4,-.23*crouch);
  }};
}

export function makeKit(scene,map){
  const material=new T.MeshBasicMaterial({map,vertexColors:true});
  const models={sina:upperBody("sina",material),nima:upperBody("nima",material)};
  scene.add(models.nima.group,models.sina.group);
  const origin=new T.Vector3(),rotation=new T.Euler();
  return {
    pose(id,x,jump,hipY,tilt,yaw,lean,crouch,bob){
      models.nima.group.visible=id==="nima";
      models.sina.group.visible=id==="sina";
      const model=models[id];
      rotation.set(tilt,yaw,lean,"YXZ");
      origin.set(0,hipY,.19).applyEuler(rotation);
      model.group.rotation.copy(rotation);
      model.group.position.set(x+origin.x,jump+.012+origin.y,origin.z);
      model.pose(crouch,bob);
    },
    dispose(){
      for(const model of Object.values(models))model.skeleton.dispose();
    },
  };
}

// Knee-length shorts, calf, sock and heel samples follow the pedal linkage.
const legs={
  nima:{
    shorts:[
      [[503,389,445],[524,380,451],[555,376,451],[582,373,423],[607,373,450],[620,388,438]],
      [[505,480,529],[517,474,538],[541,478,554],[562,504,572],[579,511,576],[599,529,559]],
    ],
    shin:[[634,391,428],[646,387,429],[673,372,422],[695,361,413],[718,361,403],
      [739,362,396],[748,362,396],[757,363,396],[765,363,391],[781,362,388],[792,362,385]],
    shoe:[[793,360,382],[799,356,385],[810,351,382],[823,347,383],[834,344,380],
      [848,341,379],[855,338,380],[866,339,378],[879,343,376]],
  },
  sina:{
    shorts:[
      [[507,1015,1071],[519,1005,1063],[540,988,1059],[557,978,1047],[583,979,1043],[600,997,1027]],
      [[505,1107,1159],[525,1101,1163],[547,1095,1164],[574,1129,1165],[610,1100,1164],[628,1118,1159]],
    ],
    shin:[[643,1120,1150],[656,1118,1150],[675,1127,1159],[697,1156,1170],[723,1160,1177],
      [750,1166,1179],[766,1166,1181],[777,1168,1181],[785,1167,1180],[798,1168,1182],[811,1170,1182]],
    shoe:[[718,987,1011],[726,982,1016],[736,978,1018],[748,976,1021],[755,973,1024],
      [768,966,1026],[777,961,1026],[786,958,1021],[798,960,1010]],
  },
};

export function makeLegs(batch,map){
  const fabric=new T.MeshBasicMaterial({map,vertexColors:true});
  const legsById={};
  for(const [id,samples] of Object.entries(legs)){
    const part=rows=>batch(surface(rows),2,fabric);
    const shorts=samples.shorts.map(spans=>part(spans.map((span,i)=>[
      [.5,.31,.05,-.27,-.45,-.5][i],0,0,[.115,.144,.146,.14,.135,.133][i],
      [.135,.156,.154,.141,.136,.131][i],span,
    ])));
    const shin=part(samples.shin.map((span,i)=>{
      const r=[.071,.075,.088,.089,.079,.066,.072,.07,.066,.061,.057][i];
      return [[.5,.4,.24,.14,0,-.116,-.151,-.194,-.25,-.4,-.5][i],0,0,r,r,span];
    }));
    const shoe=part(samples.shoe.map((span,i)=>[
      [.087,.077,.052,.025,0,-.036,-.052,-.07,-.079][i],0,
      [.066,.08,.066,.031,.013,0,0,0,0][i],
      [.055,.068,.074,.081,.084,.087,.09,.089,.083][i],
      [.074,.084,.101,.132,.155,.171,.171,.17,.157][i],span,
    ]));
    legsById[id]={shorts,shin,shoe};
  }
  return legsById;
}

// Use a strip of the rear tyre in the source image around a rotating torus.
// Duplicate vertices at the repeat boundaries to keep the tread inside its UV strip.
export function tireGeometry(){
  const pos=[],uv=[],colors=[],index=[];
  const repeats=12, steps=8, sides=18;
  for(let patch=0;patch<repeats;patch++){
    for(let i=0;i<=steps;i++){
      const angle=Math.PI*2*(patch+i/steps)/repeats;
      const t=i/steps;
      for(let j=0;j<=sides;j++){
        const a=j*2*Math.PI/sides;
        const radius=.333+.078*Math.cos(a);
        pos.push(radius*Math.cos(angle),radius*Math.sin(angle),.081*Math.sin(a));
        uv.push((424-7*t+27*Math.sin(a))/1536,1-(808+85*t)/1024);
        const shade=.32+.68*Math.max(0,Math.cos(a));
        colors.push(shade,shade,shade);
        if(i && j){
          const p=pos.length/3-1,q=p-sides-1;
          index.push(q-1,p-1,p,q-1,p,q);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.setIndex(index);
  return geo;
}
