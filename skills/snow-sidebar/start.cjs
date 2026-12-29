const {spawn}=require('node:child_process'),{setTimeout:delay}=require('node:timers/promises');
const url='http://127.0.0.1:46192/';
async function ping(){try{const r=await fetch(url+'ping',{redirect:'error',signal:AbortSignal.timeout(1500)});if(await r.text()!=='snow-sidebar-v1')throw Error('Port 46192 is occupied');return true}catch(e){if(e.message.includes('occupied'))throw e;return false}}
(async()=>{
 if(!await ping()){
  const child=spawn(process.execPath,['server.cjs'],{cwd:__dirname,detached:true,windowsHide:true,stdio:'ignore'});child.unref();
  for(let i=0;i<25;i++){await delay(160);if(await ping())break;}
 }
 if(!await ping())throw Error('Failed to start Snow Sidebar');
 console.log('READY '+url);
 if(process.platform==='win32'&&process.argv.includes('--copy')){
 const c=spawn('clip.exe',[],{windowsHide:true,stdio:['pipe','ignore','ignore']});c.on('error',()=>{});c.stdin.on('error',()=>{});c.stdin.end(url);
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
