import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Scene, Texture, Vector3 } from "three";
import { makeKit, makeLegs, tireGeometry } from "../src/ride/kit.js";

function checkSurface(geometry){
  const { position, uv } = geometry.attributes;
  assert.equal(uv.count, position.count);
  assert.ok(position.array.every(Number.isFinite));
  assert.ok(uv.array.every(v => v >= 0 && v <= 1));
  assert.ok(geometry.index.array.every(v => v < position.count));
}

test("rider UV coordinates use the supplied 1536 by 1024 texture", async () => {
  const png = await readFile(new URL("../public/ride/coastal-riders.png", import.meta.url));
  assert.equal(png.readUInt32BE(16), 1536);
  assert.equal(png.readUInt32BE(20), 1024);
  checkSurface(tireGeometry());
  makeLegs(checkSurface, new Texture());
});

test("only the chosen rider is visible and both rigs clear the overhead gate", () => {
  const scene = new Scene();
  const kit = makeKit(scene, new Texture());
  for(const id of ["nima", "sina", "nima"]){
    let previous = Infinity;
    for(const crouch of [0, .5, 1]){
      kit.pose(id, 0, 0, 1.13, 0, 0, 0, crouch, 0);
      scene.updateMatrixWorld(true);
      assert.equal(scene.children.filter(child => child.visible).length, 1);
      let top = -Infinity;
      const point = new Vector3();
      scene.traverseVisible(mesh => {
        if(!mesh.isSkinnedMesh)return;
        checkSurface(mesh.geometry);
        mesh.skeleton.update();
        const { position, uv } = mesh.geometry.attributes;
        for(let i=0; i<position.count; i++){
          assert.equal(uv.getX(i) > .5, id === "sina");
          mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
          top = Math.max(point.y, top);
        }
      });
      assert.ok(Number.isFinite(top) && top < previous);
      if(!crouch)assert.ok(top > 1.9);
      if(crouch === 1)assert.ok(top < 1.51);
      previous = top;
    }
  }
  kit.dispose();
});
