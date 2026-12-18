import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildDetailedAsset} from '../src/organize/detailed-assets.js';
import {prefabs} from '../src/organize/prefabs.js';

for(const kind of ['book','box'])test(kind+' uses varied, layered geometry inside unchanged support dimensions',()=>{
 const p=prefabs[kind],dims=[p.w,p.d,p.h].map(n=>n*.01),g=buildDetailedAsset(T,{kind,id:'reference'},dims);
 const b=new T.Box3().setFromObject(g),v=b.getSize(new T.Vector3()),mid=b.getCenter(new T.Vector3());
 assert([dims[0],dims[2],dims[1]].every((n,i)=>Math.abs(n-v.getComponent(i))<1e-5));
 assert(Math.abs(b.min.y)<1e-5&&Math.abs(mid.x)<1e-5&&Math.abs(mid.z)<1e-5);
 let meshes=0;g.traverse(n=>{if(n.isMesh)meshes++;});assert(meshes>=4);
});
