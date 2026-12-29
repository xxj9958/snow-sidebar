'use strict';
const fs=require('node:fs'), path=require('node:path');
const list=p=>{try{return fs.readdirSync(p,{withFileTypes:true})}catch{return []}};
const file=p=>{try{return fs.readFileSync(p,'utf8')}catch{return ''}};
const names=p=>list(p).filter(d=>d.isDirectory()).map(d=>d.name);
const label=s=>typeof s==='string'&&/^[\w@.\/:+-]{1,100}$/.test(s)?s:'?';
function inventory(home){
  const config=file(path.join(home,'config.toml'));
  const groups={plugins:new Map(),mcp_servers:new Map()};
  let entry, section='',model='?',provider='?';
  for(const raw of config.split(/\r?\n/)){
    const line=raw.trim();
    if(line.startsWith('[')){
      section=line;entry=null;
      const h=line.match(/^\[(plugins|mcp_servers)\.(?:"([^"]+)"|'([^']+)'|([\w-]+))\]\s*(?:#.*)?$/);
      if(h){
        const name=label(h[2]||h[3]||h[4]);
        entry={name,enabled:true};groups[h[1]].set(name,entry);
      }
    }
    const match=line.match(/^(model|model_provider)\s*=\s*["']([^'"]+)["']/);
    if(!section&&match){if(match[1]==='model')model=label(match[2]);else provider=label(match[2])}
    if(entry&&/^enabled\s*=\s*false\b/.test(line))entry.enabled=false;
  }
  const root=path.join(home,'plugins','cache');
  for(const market of names(root))for(const n of names(path.join(root,market))){
    const dir=path.join(root,market,n),name=label(n+'@'+market);
    const versions=names(dir).map(id=>path.join(dir,id)).filter(v=>fs.existsSync(path.join(v,'.codex-plugin','plugin.json')));
    if(!versions.length)continue;
    const latest=versions.sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs)[0];
    const p=groups.plugins.get(name)||{name,enabled:null};
    try{p.version=label(JSON.parse(file(path.join(latest,'.codex-plugin','plugin.json'))).version)}catch{}
    p.skills=names(path.join(latest,'skills')).filter(s=>fs.existsSync(path.join(latest,'skills',s,'SKILL.md'))).map(label);
    groups.plugins.set(name,p);
  }
  const skills=[];
  for(const base of ['skills','skills/.system'])for(const n of names(path.join(home,base))){
    if(fs.existsSync(path.join(home,base,n,'SKILL.md')))skills.push({name:label(n),system:base.includes('.system')});
  }
  let hooks=[];
  try{
    const h=JSON.parse(file(path.join(home,'hooks.json')).replace(/^\uFEFF/,'')).hooks;
    for(const [event,groups] of Object.entries(h))for(const group of groups)for(const item of group.hooks||[])
      hooks.push({event:label(event),name:/dragon-memory[\\/]+dragon\.cjs/i.test(item.command||'')?'Dragon Memory':'本地钩子'});
  }catch{}
  return {model,provider,plugins:[...groups.plugins.values()],mcp:[...groups.mcp_servers.values()],skills,hooks,configured:!!config};
}
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
function usage(obj){
  const input=count(obj.input_tokens),output=count(obj.output_tokens);
  const read=Math.min(input,count(obj.cached_input_tokens??obj.cache_read_input_tokens));
  const write=count(obj.cache_write_input_tokens??obj.cache_creation_input_tokens);
  const separate=write>0&&obj.total_tokens===input+output+write;
  return {normal:Math.max(0,input-read-(separate?0:write)),read,write,output,reason:count(obj.reasoning_output_tokens),total:count(obj.total_tokens)||input+output+(separate?write:0)};
}
function parseLine(state,line){
  if(!/^\s*\{.{0,130}"type"\s*:\s*"(?:session_meta|turn_context|event_msg)"/.test(line))return;
  if(!line.includes('"token_count"')&&!line.includes('"session_meta"')&&!line.includes('"turn_context"'))return;
  let row;try{row=JSON.parse(line)}catch{return}
  const p=row.payload;if(!p)return;
  if(row.type==='session_meta'){
    state.id=label(p.id);state.provider=label(p.model_provider);state.child=!!p.source?.subagent;
  }else if(row.type==='turn_context'){
    state.model=label(p.model);state.active=Date.parse(row.timestamp)||0;
  }else if(row.type==='event_msg'&&p.type==='token_count'&&p.info){
    const u=p.info.last_token_usage, total=p.info.total_token_usage;
    const time=Date.parse(row.timestamp);
    if(!time||(!u&&!total))return;
    const all=total?usage(total):null;
    let item=u?usage(u):null;
    if(!item&&state.prev&&all&&all.total>=state.prev.total){
      item=Object.fromEntries(Object.keys(all).map(k=>[k,Math.max(0,all[k]-state.prev[k])]));
    }
    state.prev=all;
    state.rows.push({time,model:state.model,provider:state.provider,all,item,window:count(p.info.model_context_window)});
  }
}
function readNew(f,s){
  const fd=fs.openSync(f,'r');
  try{
    const st=fs.fstatSync(fd);
    if(!s||s.ino!==st.ino||st.size<s.pos||(st.size===s.pos&&s.mtime!==st.mtimeMs))
      s={ino:st.ino,rows:[],pos:0,tail:Buffer.alloc(0),model:'?',provider:'?',id:'?',active:0};
    s.mtime=st.mtimeMs;
    const buf=Buffer.allocUnsafe(Math.min(262144,st.size-s.pos));
    while(s.pos<st.size){
      const n=fs.readSync(fd,buf,0,Math.min(buf.length,st.size-s.pos),s.pos);if(!n)break;
      s.pos+=n;
      const data=Buffer.concat([s.tail,buf.subarray(0,n)]);
      let start=0,end;
      while((end=data.indexOf(10,start))>=0){
        if(!s.skip&&end-start<1048576)parseLine(s,data.toString('utf8',start,end));
        s.skip=false;start=end+1;
      }
      if(data.length-start>1048576)s.skip=true;
      s.tail=s.skip?Buffer.alloc(0):Buffer.from(data.subarray(start));
    }
    return s;
  }finally{fs.closeSync(fd)}
}
function files(dir,depth=0){
  if(depth>4)return [];
  return list(dir).flatMap(d=>{
    const f=path.join(dir,d.name);
    return d.isDirectory()?files(f,depth+1):d.isFile()&&d.name.endsWith('.jsonl')?[f]:[];
  });
}
function merge(parts){
  const groups=new Map();
  for(const p of parts){
    if(p.id==='?')continue;
    if(!groups.has(p.id))groups.set(p.id,{id:p.id,active:0,rows:[],child:p.child});
    const g=groups.get(p.id);
    if(!g.model||p.active>=g.active){g.model=p.model;g.provider=p.provider;g.active=p.active}
    g.rows.push(...p.rows);
  }
  const out=[];
  for(const g of groups.values()){
    let prev=-1,untracked=0;
    const rows=[];
    for(const r of g.rows.sort((a,b)=>a.time-b.time)){
      if(r.all){
        if(prev===r.all.total)continue;
        const delta=r.all.total-(prev<0||prev>r.all.total?0:prev);
        untracked+=Math.max(0,delta-(r.item?.total||0));prev=r.all.total;
      }
      if(r.item?.total)rows.push({time:r.time,model:r.model,provider:r.provider,...r.item});
    }
    const last=rows.at(-1);
    out.push({id:g.id,child:g.child,model:g.model,provider:g.provider,active:Math.max(g.active,last?.time||0),
      untracked,rows});
  }
  return out.sort((a,b)=>b.active-a.active);
}
function createMeter(home){
  const cache=new Map();
  return ()=>{
    const paths=files(path.join(home,'sessions')),valid=new Set(paths);
    for(const f of cache.keys())if(!valid.has(f))cache.delete(f);
    let errors=0;
    for(const f of paths)try{cache.set(f,readNew(f,cache.get(f)))}catch{errors++;cache.delete(f)}
    return {inventory:inventory(home),sessions:merge(cache.values()),errors,available:fs.existsSync(path.join(home,'sessions'))};
  };
}
module.exports={createMeter,usage,inventory,merge};
