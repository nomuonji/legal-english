import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync(new URL('./gate.mjs', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
function run(measurement, options = {}) {
  let report, exitCode = 0;
  const mockFs = {
    readFileSync: () => JSON.stringify({voiced: options.voiced ?? true}),
    writeFileSync: (_, content) => {report = JSON.parse(content);}
  };
  const probe = {streams:[{codec_type:'video',width:1080,height:1920},{codec_type:'audio'}],
    format:{duration:String(options.duration ?? 80)}};
  new Function('fs','execFileSync','spawnSync','process','console',source)(
    mockFs, () => JSON.stringify(probe), () => measurement,
    {argv:['node','gate','fixture'],exit:code=>{exitCode=code;}},
    {log:()=>{},error:()=>{}}
  );
  return {report,exitCode};
}
const valid = 'mean_volume: -20 dB\nmax_volume: -2 dB';
test('complete successful measurement passes without changing duration gate',()=>{
  assert.equal(run({status:0,stderr:valid}).report.passed,true);
  assert.equal(run({status:0,stderr:valid},{duration:121}).report.passed,false);
  assert.equal(run({status:0,stderr:valid},{duration:10}).report.passed,false);
  assert.equal(run({status:0,stderr:valid},{voiced:false}).report.passed,false);
});
test('missing peak or missing mean is not a passing measurement',()=>{
  for(const stderr of ['mean_volume: -20 dB','max_volume: -2 dB','']){
    const {report,exitCode}=run({status:0,stderr});
    assert.equal(report.passed,false);assert.equal(exitCode,1);
  }
});
test('failed, signalled or unavailable measurement rejects even with plausible partial output',()=>{
  for(const result of [{status:1,stderr:valid},{status:null,signal:'SIGTERM',stderr:valid},{status:null,error:new Error('ENOENT'),stderr:valid}]){
    const {report,exitCode}=run(result);
    assert.equal(report.passed,false);assert.equal(exitCode,1);
  }
});
test('quiet and clipped audio still fail',()=>{
  for(const stderr of ['mean_volume: -41 dB\nmax_volume: -2 dB','mean_volume: -20 dB\nmax_volume: 0 dB']){
    assert.equal(run({status:0,stderr}).report.passed,false);
  }
});
