import * as T from "three";

// Elliptical sections, bottom to top. A higher exponent squares the sides of a car.
export function loft(rows, exponent=1, n=20) {
  const pos=[], index=[];
  const shape=v=>Math.sign(v)*Math.abs(v)**exponent;
  rows.forEach(([y,width,depth,z=0],j)=>{
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      pos.push(width*shape(Math.sin(a)),y,z+depth*shape(Math.cos(a)));
      if(j){
        const p=j*n+i, q=j*n+(i+1)%n;
        index.push(p-n,q-n,p,p,q-n,q);
      }
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Each kind of shape, regardless of colour or number of copies, takes one draw call.
export function shapes(parent,material,dynamic=false) {
  const meshes=[], pose=new T.Object3D(), tint=new T.Color();
  const axes=new T.Matrix4(), local=new T.Matrix4();
  const yAxis=new T.Vector3(0,1,0),direction=new T.Vector3();
  function frame(x,y,z,pitch=0,yaw=0,roll=0) {
    axes.makeRotationFromEuler(pose.rotation.set(pitch,yaw,roll,"YXZ"));
    axes.setPosition(x,y,z);
  }
  function batch(geometry,count,finish=material){
    const mesh=new T.InstancedMesh(geometry,finish,count);
    mesh.count=0;
    if(dynamic){
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    meshes.push(mesh);
    parent.add(mesh);
    return (color,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0)=>{
      pose.position.set(x,y,z);
      if(rx===null)pose.quaternion.setFromUnitVectors(yAxis,direction);
      else pose.rotation.set(rx,ry,rz,"YXZ");
      pose.scale.set(w,h,d);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count,local.multiplyMatrices(axes,pose.matrix));
      mesh.setColorAt(mesh.count++,tint.set(color));
    };
  }
  const box=batch(new T.BoxGeometry(),dynamic?450:950);
  const ball=batch(new T.SphereGeometry(.5,dynamic?14:8,dynamic?10:5),dynamic?160:450);
  const tube=batch(new T.CylinderGeometry(.5,.5,1,dynamic?16:9),dynamic?300:140);
  const taper=batch(new T.CylinderGeometry(.38,.5,1,12),90);
  const cone=batch(new T.CylinderGeometry(.075,.5,1,12),32);
  function rod(color,a,b,r,shape=tube,depth=r){
    direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=direction.length();
    direction.normalize();
    shape(color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,length,depth,null);
  }
  function reset(){
    frame(0,0,0);
    for(const mesh of meshes)mesh.count=0;
  }
  function flush(){
    for(const mesh of meshes){
      if(mesh.count>mesh.instanceMatrix.count)throw Error("Ride geometry capacity exceeded");
      if(!mesh.count)continue;
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,mesh.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  }
  return {batch,frame,box,ball,tube,taper,cone,rod,reset,flush};
}

export function paint(width,height,draw) {
  const c=document.createElement("canvas");
  c.width=width;c.height=height;
  draw(c.getContext("2d"),width,height);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function shadowMaterial(){
  const map=paint(64,64,ctx=>{
    const gradient=ctx.createRadialGradient(32,32,1,32,32,32);
    gradient.addColorStop(0,"#17132fe0");
    gradient.addColorStop(.58,"#17132f98");
    gradient.addColorStop(1,"#17132f00");
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,64,64);
  });
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
}
