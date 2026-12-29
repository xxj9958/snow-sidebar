(()=>{
 const q=id=>document.getElementById(id);
 const set=(id,value)=>q(id).textContent=value;
 const store=(k,v)=>{try{localStorage.setItem('snow.'+k,v);return true}catch{return false}};
 const get=k=>{try{return localStorage.getItem('snow.'+k)||''}catch{return ''}};
 function fold(hide){q('home').hidden=hide;q('fold').setAttribute('aria-expanded',String(!hide));set('fold',hide?'⌄':'⌃')}
 fold(get('fold')==='1');
 q('fold').onclick=()=>{fold(!q('home').hidden);store('fold',q('home').hidden?'1':'0')};
 let i=0,active=0,until=0,last='',total=0;
 function show(name,line,hint){
  const src='/'+name+'.png';if(q('pose').getAttribute('src')!==src)q('pose').src=src;
  set('talk',line);set('hint',hint)
 }
 function refresh(){
  if(Date.now()<until||document.hidden)return;
  const age=Date.now()-active;
  if(age<45000)show('work','刚记下了一笔用量',last);
  else if(age>300000&&active)show('sleep','我先打个盹…','有新用量时我会醒来');
  else show('idle','今天一起做点什么？','点我摸摸头，或查看下方用量');
 }
 window.snowUpdate=g=>{
  active=g.rows.at(-1)?.time||0;
  last='最近一次 · '+(g.rows.at(-1)?.total||0).toLocaleString()+' Token';
  total=g.rows.reduce((n,r)=>n+r.total,0);refresh()
 };
 q('dragon').onclick=()=>{
  const remarks=[['happy','摸到龙角啦！','再点一下，看看所选会话用量'],['work',total.toLocaleString()+' Token','所选会话的累计记录'],['grump','不许揪尾巴哦。','右上角可以收起我'],['sleep','陪你歇一会儿。','记得喝口水呀']];
  until=Date.now()+4800;show(...remarks[i++%remarks.length])
 };
 setInterval(refresh,1100);
 setInterval(()=>{if(!document.hidden&&!q('home').hidden&&q('pose').getAttribute('src')==='/idle.png'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){q('pose').src='/blink.png';setTimeout(refresh,145)}},5100);
 const box=q('memo');box.value=get('note');
 box.oninput=()=>set('saved',store('note',box.value)?'已保存 · '+box.value.length+' 字':'保存失败，请复制备份');
 q('copy').onclick=async()=>{try{await navigator.clipboard.writeText(box.value);set('saved','已复制')}catch{box.select();set('saved','请按 Ctrl+C 复制')}};
})();
