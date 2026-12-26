// Squeezes trees and plants (npz -> raw by packveg.py) into one small file per set
import fs from 'fs'; import {MeshoptEncoder as ME} from '../node/node_modules/meshoptimizer/index.js'; await ME.ready;
const set=process.argv[2]; const J=JSON.parse(fs.readFileSync(`/tmp/w/${set}.json`)); const R=fs.readFileSync(`/tmp/w/${set}.raw`); const bufs=[];let off=0;const out={};
for(const [name,lods] of Object.entries(J)){out[name]={sc:lods.sc,uv:lods.uv,l:[]};for(const l of lods.l){const v=new Uint8Array(R.subarray(l.v,l.v+l.n*l.st));const idx=new Uint32Array(R.buffer.slice(R.byteOffset+l.i,R.byteOffset+l.i+l.m*4));
  const [remap,un]=ME.reorderMesh(idx,true,true);const nv=new Uint8Array(un*l.st);for(let i=0;i<l.n;i++)if(remap[i]!==0xffffffff)nv.set(v.subarray(i*l.st,(i+1)*l.st),remap[i]*l.st);
  const a=ME.encodeVertexBuffer(nv,un,l.st),b=ME.encodeIndexBuffer(new Uint8Array(idx.buffer),idx.length,4);bufs.push(a,b);out[name].l.push([un,off,a.length,idx.length,off+a.length,b.length]);off+=a.length+b.length}}
fs.mkdirSync('../assets/pack',{recursive:true});fs.writeFileSync(`../assets/pack/${set}.bin`,Buffer.concat(bufs));fs.writeFileSync(`../assets/pack/${set}.json`,JSON.stringify(out));console.log(set,Object.keys(out).length,'pieces',off,'bytes');
