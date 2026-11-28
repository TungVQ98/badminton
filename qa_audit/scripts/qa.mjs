import {bootstrapServer,findPython} from './server.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {dir,root,read,snapshot,sync,save,json,statuses} from '../sync.mjs';
import {applyImpact,conclusion,queue,unresolved} from './state.mjs';

const modes=['QA','QA UI','QA ALL','QA RETEST','QA FIX','QA VERIFY','QA STATUS','QA DASHBOARD','QA RESUME','QA FINAL'];
const bootstrapModes=['QA','QA UI','QA ALL','QA RETEST','QA VERIFY','QA RESUME','QA FINAL'];
const [verb='status',...args]=process.argv.slice(2);
const mode=args[0]??'QA RESUME';
const data=read();
sync(data,false,true);
const at=new Date().toISOString();
const counts=Object.fromEntries(statuses.map(s=>[s,data.cases.filter(t=>t.status===s).length]));
const view=tests=>tests.map(t=>({id:t.id,status:t.status,name:t.name,reason:t.reason,automation:t.automation}));
const open=data.bugs.filter(unresolved);
const executable=(cmd,...argv)=>{
  const r=spawnSync(cmd,argv,{cwd:root,encoding:'utf8',timeout:3000,windowsHide:true});
  return r.status===0?r.stdout.trim()||r.stderr.trim()||true:null;
};

async function bootstrap() {
  let report;
  try {report={status:'READY',...await bootstrapServer()};}
  catch(error){report={status:'BLOCKED',reason:error.message};}
  const log='logs/server-bootstrap-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  fs.writeFileSync(path.join(dir,log),json(report));
  data.session.server={...report,evidence:log};
  const covered=new Set(['QA-17-02','QA-18-01','QA-23-01']);
  for(const test of data.cases.filter(t=>covered.has(t.id)&&t.status==='BLOCKED')) {
    if(report.status==='READY') test.unblocked=true;
    else delete test.unblocked;
  }
  const blockers=(data.session.blockers??[]).filter(text=>!text.startsWith('Chưa có Python')&&!text.startsWith('SERVER BOOTSTRAP'));
  if(report.status==='BLOCKED') blockers.push('SERVER BOOTSTRAP: '+report.reason);
  data.session.blockers=blockers;
  data.session.updatedAt=new Date().toISOString();
  save(data);
  console.log(json(data.session.server));
  return report;
}

if (verb==='bootstrap') {
  if ((await bootstrap()).status!=='READY') process.exitCode=1;
} else if (verb==='status') {
  console.log(json({source:data.source.id,commit:data.source.commit,total:data.cases.length,
    groups:Object.keys(data.groups).length,counts,completion:((counts.PASS+counts.VERIFIED)*100/Math.max(data.cases.length,1)).toFixed(1)+'%',
    bugs:open.map(({id,status,severity,title})=>({id,status,severity,title})),next:view(queue(data,'QA RESUME').slice(0,1)),conclusion:conclusion(data)}));
} else if (verb==='check'||verb==='dashboard') {
  if (verb==='dashboard') sync(data);
  sync(data,true);
  console.log('Báo cáo đồng nhất với registry.');
} else if (verb==='env') {
  const win=process.platform==='win32';
  const locate=name=>win?executable('where.exe',name):executable('which',name);
  const programs=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean);
  const browser=name=>programs.map(p=>path.join(p,name)).filter(p=>fs.existsSync(p));
  const require=createRequire(path.join(root,'package.json'));
  const installed=name=>{try{return require.resolve(name);}catch{return null;}};
  let python=null;
  try {python=findPython();} catch {}
  console.log(json({node:process.version,python,
    virtualenv:['.venv','venv'].filter(p=>fs.existsSync(path.join(root,p))),
    manifests:['package.json','requirements.txt','pyproject.toml'].filter(p=>fs.existsSync(path.join(root,p))),
    backend:fs.existsSync(path.join(root,'main.py')),frontend:data.cases.flatMap(t=>t.files).find(f=>f.endsWith('.html')),
    qaDatabase:'Dùng SQLite mới cho mỗi lần chạy backend; không dùng DB có sẵn.',
    qaPorts:win?executable('netstat','-ano','-p','tcp')?.toString().split(/\r?\n/).filter(line=>/:(8765|18765)\s/.test(line)):null,
    chrome:locate('chrome')??browser('Google/Chrome/Application/chrome.exe'),
    firefox:locate('firefox')??browser('Mozilla Firefox/firefox.exe'),
    playwright:installed('playwright')??installed('@playwright/test'),
    browserMcp:'Agent xác minh bằng công cụ tương tác trong phiên.'}));
} else if (verb==='plan') {
  if (!modes.includes(mode)) throw Error('Lệnh QA không hợp lệ: '+mode);
  if (mode==='QA FIX') console.log(json(open.filter(b=>['OPEN','REOPENED','IN PROGRESS'].includes(b.status))
    .sort((a,b)=>(/^P[0-3]$/.test(a.severity)?a.severity:'P4').localeCompare(/^P[0-3]$/.test(b.severity)?b.severity:'P4'))));
  else if (['QA STATUS','QA DASHBOARD'].includes(mode)) console.log(json([]));
  else console.log(json(view(queue(data,mode))));
} else if (verb==='impact'||verb==='run') {
  const option=(name)=>{const i=args.indexOf(name);return i===-1?null:args[i+1];};
  if (verb==='run'&&!bootstrapModes.includes(mode)) {
    throw Error('Hãy dùng Agent thực hiện lệnh này theo QA_COMMANDS.md: '+mode);
  }
  const next=snapshot(data);
  const analysis=applyImpact(data,next,at,{indirect:option('--indirect')?.split(',').filter(Boolean)??[],reason:option('--reason')});
  data.session.updatedAt=at;
  if (verb==='run') {
    const env=spawnSync(process.execPath,[process.argv[1],'env'],{cwd:root,encoding:'utf8',timeout:25000,windowsHide:true});
    if (env.status===0) {
      const log='logs/environment-'+at.replace(/[:.]/g,'-')+'.json';
      fs.writeFileSync(path.join(dir,log),env.stdout);
      data.session.environment=log;
    }
    if (mode!=='QA RESUME'||!data.session.startedAt) {
      data.session.startedAt=at;
      data.session.id='QA-'+at;
    }
    data.session.phase=mode;
  }
  save(data);
  console.log(json(analysis));
  if (verb==='run') {
    const server=await bootstrap();
    const pending=queue(data,mode);
    const selected=(mode==='QA VERIFY'?[]:pending).filter(t=>t.automation==='run-smoke.mjs'&&(t.status!=='BLOCKED'||t.unblocked)&&
      (!['QA-17-02','QA-18-01','QA-23-01'].includes(t.id)||server.status==='READY')).map(t=>t.id);
    const smoke=data.cases.find(t=>t.id==='QA-25-01'&&t.automation==='run-smoke.mjs');
    if (mode==='QA FINAL'&&smoke&&!selected.includes(smoke.id)) selected.push(smoke.id);
    if (selected.length) {
      const result=spawnSync(process.execPath,[path.join(dir,'run-smoke.mjs'),...selected],{cwd:root,stdio:'inherit',windowsHide:true});
      if (result.error||result.signal) throw result.error??Error('Automation gián đoạn: '+result.signal);
      process.exitCode=result.status??1;
    }
    const latest=read();
    sync(latest,true);
    console.log(json({remaining:view(queue(latest,mode).filter(t=>!selected.includes(t.id)||t.status==='FAIL'||t.status==='IN PROGRESS')),conclusion:conclusion(latest)}));
  }
} else throw Error('Lệnh script không hợp lệ: '+verb);
