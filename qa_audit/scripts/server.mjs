import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {dir,root,fileHash,hash,json} from '../sync.mjs';

const runtime=path.join(dir,'runtime');
const manifest=path.join(runtime,'server.json');
const entry='main.py';
const win=process.platform==='win32';

export function findPython() {
  const candidates=[];
  if(process.env.QA_PYTHON) candidates.push([process.env.QA_PYTHON]);
  const environments=[process.env.VIRTUAL_ENV,...['.venv','venv','env'].map(n=>path.join(root,n))].filter(Boolean);
  for(const location of environments) {
    const binary=path.join(location,win?'Scripts/python.exe':'bin/python');
    if(fs.existsSync(binary)) candidates.push([binary]);
  }
  candidates.push(['python'],['python3'],['py','-3']);
  if(win) {
    const local=process.env.LOCALAPPDATA;
    const programs=process.env.ProgramFiles;
    for(const home of [local&&path.join(local,'Programs/Python'),programs].filter(Boolean)){
      try {
        for(const folder of fs.readdirSync(home)) {
          if(/^Python3/i.test(folder)) candidates.push([path.join(home,folder,'python.exe')]);
          if(/^Maxon Cinema 4D \d+$/.test(folder)) candidates.push([path.join(home,folder,'resource/modules/python/libs/win64/python.exe')]);
        }
      } catch(error) {
        if(!['ENOENT','EACCES','EPERM'].includes(error.code)) throw error;
      }
    }
  }
  for(const [command,...args] of candidates) {
    const probe=spawnSync(command,[...args,'-I','-B','-c',
      'import sys, sqlite3, http.server; assert sys.version_info >= (3,9); print(sys.executable); print(sys.version.split()[0]); print(sqlite3.sqlite_version)'],
      {cwd:root,encoding:'utf8',timeout:3500,windowsHide:true});
    if(probe.status===0) {
      const [executable,version,sqlite]=probe.stdout.trim().split(/\r?\n/);
      return {executable,version,sqlite};
    }
  }
  throw Error('Không tìm thấy Python 3.9+ có sqlite3/http.server qua QA_PYTHON, virtualenv, PATH, Python Launcher hoặc thư mục cài đặt.');
}

const get=async (url,options={})=>fetch(url,{redirect:'error',signal:AbortSignal.timeout(1500),...options});
const shaText=text=>hash(Buffer.from(text));
function pageFor(page,attribute) {
  return page.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
    .replace('<html lang="vi">','<html lang="vi" '+attribute+' data-qa-local>');
}

async function ready(info,page) {
  try {
    const [consolePage,viewer,live,admin]=await Promise.all([
      get(info.btc),get(info.viewer),get(info.origin+'/api/live'),get(info.origin+'/admin/sync')
    ]);
    if (![consolePage,viewer,live,admin].every(r=>r.ok&&r.headers.get('content-security-policy')==="connect-src 'self'")) return false;
    const [btcBody,viewerBody,liveBody,status]=await Promise.all([consolePage.text(),viewer.text(),live.json(),admin.json()]);
    return shaText(btcBody)===shaText(pageFor(page,'data-local-publisher'))&&
      shaText(viewerBody)===shaText(pageFor(page,'data-live-viewer'))&&
      (liveBody===null||typeof liveBody==='object')&&['idle','pending','sent'].includes(status.state);
  } catch {return false;}
}

function freePort() {
  return new Promise((resolve,reject)=>{
    const socket=net.createServer();
    socket.once('error',reject);
    socket.listen(0,'127.0.0.1',()=>{
      const {port}=socket.address();
      socket.close(error=>error?reject(error):resolve(port));
    });
  });
}

export async function bootstrapServer({fresh=false}={}) {
  const source=fs.readFileSync(path.join(root,entry),'utf8');
  const frontend=source.match(/\bHTML\s*=\s*ROOT\s*\/\s*"([^"\/\\]+\.html)"/)?.[1];
  if(!frontend||!source.includes('--qa-local')||!source.includes('--no-browser')||
      !source.includes('if not args.qa_local:')||!source.includes('if args.qa_local else DATABASE')) {
    throw Error('Hợp đồng main.py thay đổi. Cần xác minh lại chế độ QA cô lập trước khi chạy.');
  }
  const hashes={[entry]:fileHash(entry),[frontend]:fileHash(frontend)};
  const page=fs.readFileSync(path.join(root,frontend),'utf8');
  fs.mkdirSync(runtime,{recursive:true});
  try {
    if(fresh)throw Object.assign(Error('Fresh QA instance'),{code:'ENOENT'});
    const old=JSON.parse(fs.readFileSync(manifest,'utf8'));
    const origin='http://127.0.0.1:'+old.port;
    if(Number.isInteger(old.port)&&old.port>0&&old.port<=65535&&old.mode==='qa-local'&&
        old.origin===origin&&old.btc===origin+'/'&&old.viewer===origin+'/viewer'&&
        Object.keys(hashes).every(file=>old.hashes[file]===hashes[file])&&await ready(old,page)) {
      return {...old,reused:true};
    }
  } catch(error) {
    if(!['ENOENT',undefined].includes(error.code)) throw error;
  }

  const python=findPython();
  const port=await freePort();
  const origin='http://127.0.0.1:'+port;
  const folder=fs.mkdtempSync(path.join(runtime,'server-'));
  for (const file of [entry,frontend]) {
    fs.copyFileSync(path.join(root,file),path.join(folder,file));
    if(hash(fs.readFileSync(path.join(folder,file)))!==hashes[file]) throw Error('Source thay đổi trong khi sao chép '+file);
  }
  const log=path.join(folder,'server.log');
  const output=fs.openSync(log,'a');
  let child;
  try {
    child=spawn(python.executable,['-I','-B',entry,'--qa-local','--no-browser','--port',String(port)],
      {cwd:folder,stdio:['ignore',output,output],detached:true,windowsHide:true});
  } finally {fs.closeSync(output);}
  let failure;
  child.once('error',error=>{failure=error;});
  const info={mode:'qa-local',pid:child.pid,port,origin,btc:origin+'/',viewer:origin+'/viewer',hashes,python,
    database:path.join(folder,'vq-qa-'+port+'.sqlite3'),log,startedAt:new Date().toISOString()};
  for(let attempt=0;attempt<25;attempt++){
    if(failure||child.exitCode!==null) break;
    const output=fs.readFileSync(log,'utf8');
    if(output.includes('BTC: '+origin)&&await ready(info,page)) {
      const temporary=manifest+'.'+process.pid+'.tmp';
      fs.writeFileSync(temporary,json(info));
      fs.renameSync(temporary,manifest);
      child.unref();
      return {...info,reused:false};
    }
    await delay(200);
  }
  if(child.exitCode===null&&child.pid) child.kill();
  throw Error('main.py QA không sẵn sàng. '+(failure?.message??'Xem log khởi động: '+log));
}
