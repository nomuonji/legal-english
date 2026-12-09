import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync(new URL('./queue.mjs',import.meta.url),'utf8').replace(/^import .*;\n/gm,'');
function run(cmd,files,error){
  let out='';
  const mockFs={
    readdirSync:()=>{if(error)throw Object.assign(new Error(error),{code:error});return Object.keys(files);},
    readFileSync:p=>files[p.split('/').at(-1)]
  };
  new Function('fs','process',source)(mockFs,{argv:['node','queue',cmd],stdout:{write:s=>{out+=s;}}});
  return out;
}
test('absent queue directory has the same meaning as an empty queue',()=>{
  assert.equal(run('next',{},'ENOENT'),'');
  assert.equal(run('count',{},'ENOENT'),'0');
  assert.equal(run('next',{}),'');
  assert.equal(run('count',{}),'0');
});
test('oldest valid entry is chosen, ties are stable, unrelated files ignored',()=>{
  const files={'z.json':'{"queuedAt":"2026-01-01"}','a.json':'{"queuedAt":"2026-01-01"}','b.json':'{"queuedAt":"2026-02-01"}','README.md':'ignore'};
  assert.equal(run('next',files),'a');
  assert.equal(run('count',files),'3');
});
test('non-absence errors and corrupt JSON remain failures',()=>{
  assert.throws(()=>run('next',{},'EACCES'),/EACCES/);
  assert.throws(()=>run('count',{},'ENOTDIR'),/ENOTDIR/);
  assert.throws(()=>run('next',{'bad.json':'broken'}),SyntaxError);
});
