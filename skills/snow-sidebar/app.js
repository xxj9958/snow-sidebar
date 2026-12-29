'use strict';
const $=s=>document.getElementById(s), C=PulseCost;
const fields=['普通输入','缓存读取','缓存写入','输出'];
const text=(id,s)=>$(id).textContent=s;
const fmt=n=>n.toLocaleString('en-US');
const time=t=>new Date(t).toTimeString().slice(0,8);
function el(tag,s,cls){const e=document.createElement(tag);if(s!=null)e.textContent=s;if(cls)e.className=cls;return e}
function option(s,id){const e=el('option',s);e.value=id;return e}
let data,scope='session',selected='',tab='usage',snapshot='',unit='CNY',fx=7.2,custom={};
try{const saved=JSON.parse(localStorage.pulse1||'{}');if(saved.fx>0)fx=saved.fx;if(saved.unit==='USD')unit='USD';for(const [k,v] of Object.entries(saved.rates||{}))if(C.valid(v))custom[k]=v}catch{}
function persist(){try{localStorage.pulse1=JSON.stringify({unit,fx,rates:custom});return true}catch{return false}}
function money(n){return (unit==='USD'?'$':'¥')+(n*(unit==='USD'?1:fx)).toLocaleString('en-US',{minimumFractionDigits:4,maximumFractionDigits:6})}
function current(){
  const g=data.sessions.find(s=>s.id===selected)||data.sessions.find(s=>!s.child&&s.active)||data.sessions[0];
  const {provider,model}=data.inventory;
  return g||{rows:[],model,provider,id:'',untracked:0};
}
function pair(g){return C.key(g.provider==='?'?data.inventory.provider:g.provider,g.model==='?'?data.inventory.model:g.model)}
function render(){
  if(!data)return;
  if(selected&&!data.sessions.some(x=>x.id===selected))selected='';
  const g=current(),k=pair(g),rates={...C.defaults,...custom},last=g.rows.at(-1);
  const today=new Date().setHours(0,0,0,0);
  const rows=scope==='today'?data.sessions.flatMap(s=>s.rows).filter(r=>r.time>=today).sort((a,b)=>a.time-b.time):scope==='last'?(last?[last]:[]):g.rows;
  const sum=C.sum(rows,rates),has=rows.length>sum.missing;
  text('unit',unit+' ⇄');
  text('period',({session:'会话估算',last:'最近一次估算',today:'今日全部会话估算'})[scope]+(sum.missing?' · 部分计价':''));
  text('amount',has?money(sum.dollars):'—');
  text('model',k+(scope==='today'?' · 选中会话':''));
  text('total',fmt(sum.total)+' tokens');
  $('counts').replaceChildren();$('rates').replaceChildren();
  fields.forEach((name,i)=>{
    const row=el('div',null,'grid'),key=el('span',name);
    key.prepend(el('i',null,'dot d'+i));
    row.append(key,el('span',fmt(sum.counters[i])),el('span',has?money(sum.costs[i]):'—'));$('counts').append(row);
    const p=el('div',null,'row');p.append(el('span',name),el('b',rates[k]?'$'+rates[k][i]:'待设置'));$('rates').append(p);
  });
  text('source','美元 / 百万 Token · '+(custom[k]?'自定义':rates[k]?'预置报价':'未配置')+(unit==='CNY'?' · 汇率 '+fx:''));
  const warnings=[];
  if(!data.available)warnings.push('未找到本机会话目录。');
  else if(!rows.length)warnings.push('暂无对应的用量记录。');
  if(data.errors)warnings.push(data.errors+' 个文件读取失败。');
  if(sum.missing)warnings.push(sum.missing+' 次用量缺少单价，未计入费用。');
  if(scope==='session'&&g.untracked)warnings.push('另有 '+fmt(g.untracked)+' 个历史 Token 缺少分项，未计入。');
  if(scope==='today')warnings.push('按本机日期汇总可见记录，包含子任务。');
  $('warning').hidden=!warnings.length;text('warning',warnings.join(' '));
  const trend=(scope==='today'?rows:g.rows).slice(-24),values=trend.map(r=>{const s=C.sum([r],rates);return s.missing?null:s.dollars});
  const max=Math.max(.000000001,...values);
  const chart=$('chart');chart.replaceChildren();
  values.forEach((v,i)=>{
    const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
    const h=v===null?3:Math.max(2,46*v/max);
    for(const [key,val] of Object.entries({x:2+(24-values.length+i)*13.3,y:51-h,width:9,height:h,rx:2,fill:v===null?'#a1aab4':i===values.length-1?'#e6ceff':'#9280df'}))rect.setAttribute(key,val);
    const title=document.createElementNS(rect.namespaceURI,'title');title.textContent=time(trend[i].time)+' · '+(v===null?'待设置':money(v));rect.append(title);chart.append(rect);
  });
  text('chartText','最近 '+values.length+' 次请求');
  text('last',trend.length?'末次 '+time(trend.at(-1).time):'等待更新');
  text('pluginTab','扩展');
  const opts=[option('自动 · 最近活跃主会话 '+(selected?'':g.id.slice(-6)),'')];
  for(const s of data.sessions)opts.push(option((s.child?'子任务 ':'')+new Date(s.active).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})+' · '+s.model+' · '+s.id.slice(-6),s.id));
  if(document.activeElement!==$('session')){$('session').replaceChildren(...opts);$('session').value=selected}
  $('session').disabled=scope==='today';
  if(tab==='plugins')plugins();window.snowUpdate?.(g);
}
function plugins(){
  if(!data)return;
  const inv=data.inventory,filter=$('filter').value.trim().toLowerCase();
  const box=$('list');box.replaceChildren();
  function group(name,items){
    const match=items.filter(x=>x[0].toLowerCase().includes(filter));
    if(!match.length&&filter)return;
    box.append(el('h3',name+' · '+match.length));
    for(const [a,b,off] of match){const row=el('div',null,'item');row.append(el('span',a),el('small',b,off?'off':''));box.append(row)}
  }
  if(!inv.configured)box.append(el('p','未读取到用户配置'));
  group('Codex 插件',inv.plugins.map(p=>[p.name+(p.version?' · '+p.version:''),p.enabled===null?'仅缓存':p.enabled?'已启用':'已禁用',!p.enabled]));
  group('MCP 服务',inv.mcp.map(m=>[m.name,m.enabled?'已配置':'已禁用',!m.enabled]));
  group('本地钩子',inv.hooks.map(h=>[h.name+' · '+h.event,'已登记']));
  group('技能',inv.skills.map(s=>[s.name,s.system?'内置':'本地']).concat(inv.plugins.flatMap(p=>(p.skills||[]).map(n=>[n,p.name.split('@')[0],!p.enabled]))));
  if(!box.children.length)box.append(el('p','没有匹配项'));
}
function fill(){
  const k=$('pair').value,a=custom[k]||C.defaults[k]||[];
  fields.forEach((_,i)=>$('p'+i).value=a[i]??'');$('fx').value=fx;text('feedback','');
}
function pricing(){
  if(!data)return;
  const set=new Set([pair(current()),...Object.keys(custom),...Object.keys(C.defaults)]);
  for(const s of data.sessions)for(const r of s.rows)set.add(C.key(r.provider,r.model));
  $('pair').replaceChildren(...Array.from(set,k=>option(k,k)));fill();
}
function switchTab(t){
  tab=t;document.querySelectorAll('section').forEach(s=>s.hidden=s.id!==t);
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
  if(t==='plugins')plugins();if(t==='note')$('memo').focus();if(t==='price')pricing();
}
fields.forEach((n,i)=>{const label=el('label',n),input=el('input');Object.assign(input,{id:'p'+i,type:'number',min:'0',max:'9999999',step:'any',required:true});label.append(input);$('inputs').append(label)});
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
document.querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>{scope=b.dataset.scope;document.querySelectorAll('[data-scope]').forEach(e=>e.classList.toggle('on',e===b));render()});
$('filter').oninput=plugins;$('edit').onclick=()=>switchTab('price');$('pair').onchange=fill;
$('session').onchange=()=>{selected=$('session').value;render()};
$('unit').onclick=()=>{unit=unit==='USD'?'CNY':'USD';persist();render()};
document.querySelector('form').onsubmit=e=>{
  e.preventDefault();if(!$('pair').value)return;
  custom[$('pair').value]=fields.map((_,i)=>Number($('p'+i).value));fx=Number($('fx').value);
  text('feedback',persist()?'已保存，估算已更新。':'仅本次生效，浏览器未允许保存。');render();
};
$('reset').onclick=()=>{delete custom[$('pair').value];persist();fill();render()};
async function tick(){
  try{
    const resp=await fetch('/data',{headers:{'X-Codex-Pulse':'1'},signal:AbortSignal.timeout(6000)});
    if(!resp.ok)throw Error();
    const raw=await resp.text();
    if(raw!==snapshot||new Date().toDateString()!==window.lastDay){
      const init=!data;data=JSON.parse(raw);render();if(init&&tab==='price')pricing();snapshot=raw;window.lastDay=new Date().toDateString();
    }
    $('live').className='';text('live','● '+time(Date.now()));$('err').hidden=true;
  }catch{
    $('live').className='bad';text('live','离线');$('err').hidden=false;text('err','数据暂停更新，请重新启动雪鳞侧栏。');
  }finally{setTimeout(tick,2000)}
}
tick();
