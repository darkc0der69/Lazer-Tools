import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
const root=process.cwd();let fail=0;
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()&&e.name!=='.git'?walk(path.join(d,e.name)):[path.join(d,e.name)]);
for(const f of walk(root).filter(f=>f.endsWith('.js'))){try{execFileSync(process.execPath,['--check',f],{stdio:'pipe'});}catch(e){console.error('syntax',f);fail++;}}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const m of html.matchAll(/(?:src|href)="\.\/([^"?#]+)/g)){if(!fs.existsSync(path.join(root,m[1]))){console.error('missing referenced',m[1]);fail++;}}
const v=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8'));
const pal=fs.readFileSync(path.join(root,'palette-index.js'),'utf8');
const n=(pal.match(/"hub":/g)||[]).length;
console.log('version',v,'palette items',n);
if(n!==v.count){console.error('count mismatch palette',n,'version',v.count);fail++;}
if(fail)process.exit(1);console.log('smoke ok');
