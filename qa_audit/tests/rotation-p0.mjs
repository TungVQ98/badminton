import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {dir,read,fileHash,json} from '../sync.mjs';
import path from 'node:path';

const {server}=read().session;
assert.equal(server.status,'READY');
assert.equal(server.hashes['Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html'],fileHash('Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html'));
const response=await fetch(server.btc);
assert.equal(response.status,200);
const html=await response.text();
assert.match(html,/data-local-publisher data-qa-local/);
const script=html.split('<script>')[1].split('</script>')[0];
new vm.Script(script);
const E=vm.runInNewContext(script.split('(function v10ui(E)')[0]+'\nEngine');

function create(n,extra={}) {
  const config={...E.D,n,...extra};
  const state=E.create(config,E.sample(config),true,false,true);
  state.manualRotation=state.manualRoundDraw=state.manualMedalDraw=true;
  return state;
}
function play(state,until=()=>false){
  const rotations=[];
  while(state.phase!=='DONE'&&!until(state)){
    const round=state.rounds.at(-1);
    const match=E.pending(state)[0];
    if(match) E.result(state,match.id,0,'21-12');
    else if(round.awaitingDraw) E.drawRound(state,round.index);
    else {
      const next=E.waitingRotations(state)[0];
      if(!next) {
        assert(round.needsRule,'Unexpected deadlock');
        return {rotations,held:round.needsRule};
      }
      assert.equal(next.expectedTeamCount,4);
      const before=JSON.stringify(state);
      const draft=E.cp(state);
      E.rotate(draft,next.nodeId);
      const proposal=draft.draws.at(-1);
      const avoid=E.pairingKey(proposal.newIds.map(id=>E.team(draft,id).players));
      assert.equal(JSON.stringify(state),before);
      E.rotate(state,next.nodeId,1,avoid);
      assert.equal(next.matchIds.length,2);
      const result=state.draws.at(-1);
      assert.notEqual(E.pairingKey(result.newIds.map(id=>E.team(state,id).players)),avoid);
      assert.throws(()=>E.rotate(state,next.nodeId));
      E.verify(state);
      rotations.push(next.nodeId);
    }
  }
  E.verify(state);
  return {rotations};
}
const tests=[];
let recoveredSnapshot;
const legacyPath=path.join(dir,'fixtures','rotation-16-legacy.json');
if(fs.existsSync(legacyPath)){
  const legacy=JSON.parse(fs.readFileSync(legacyPath,'utf8'));
  const before=JSON.stringify({matches:legacy.matches,players:legacy.players.map(p=>[p.totalMatches,p.totalWins,p.totalLosses,p.matchHistory]),log:legacy.resultLog});
  assert(E.recoverRotations(legacy));
  assert.equal(JSON.stringify({matches:legacy.matches,players:legacy.players.map(p=>[p.totalMatches,p.totalWins,p.totalLosses,p.matchHistory]),log:legacy.resultLog}),before);
  assert.equal(E.recoverRotations(legacy),false);
  assert.equal(E.waitingRotations(legacy).length,4);
  const groups=E.waitingRotations(legacy).map(n=>n.nodeId);
  const continued=play(legacy);
  assert.equal(legacy.phase,'DONE');
  recoveredSnapshot=legacy;
  const edit=legacy.matches.find(m=>m.winner!==null);
  E.verify(E.rebuildResult(legacy,edit.id,edit.winner,'21-10',false,null).next);
  tests.push({scope:'saved 16-team fixture',groups,preservedConfirmedMatches:16,phase:legacy.phase,...continued});
}
for(const [n,extra] of [[8,{}],[16,{}],[16,{mode:'mixed'}],[32,{}],[22,{}],[5,{format:'fixed'}],[5,{}],[2,{format:'fixed'}]]){
 const state=create(n,extra),result=play(state);
 tests.push({n,format:state.c.format,mode:state.c.mode,phase:state.phase,scored:state.matches.filter(m=>m.winner!==null).length,byes:state.rounds[0].byes.length,...result});
 if([8,16,32].includes(n)||extra.format==='fixed') assert.equal(state.phase,'DONE');
}
if(recoveredSnapshot) {
  const body=JSON.stringify(recoveredSnapshot);
  E.verify(JSON.parse(body));
  const publish=await fetch(server.origin+'/admin/sync',{method:'POST',body,
    headers:{Origin:server.origin,'Content-Type':'application/json'}});
  assert.equal(publish.status,202);
  const live=await fetch(server.origin+'/api/live');
  assert.equal(live.status,200);
  assert.equal(await live.text(),body);
  tests.push({scope:'QA HTTP/SQLite roundtrip',accepted:publish.status,read:live.status,bytes:Buffer.byteLength(body)});
}
console.log(json({source:server.hashes,entry:server.btc,method:'Engine loaded from main.py; explicit result/rotate calls; no sim; not browser E2E',tests}));
