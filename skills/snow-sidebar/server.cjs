'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createMeter}=require('./meter.cjs');
const port=46192,host='127.0.0.1:'+port,url='http://'+host;
function server(home) {
  const meter=createMeter(home);
  let last=Date.now(),stamp=0,data;
  const assets={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/cost.js':['cost.js','text/javascript']};
  for(const f of ["idle","blink","work","happy","sleep","grump"])assets['/'+f+'.png']=[f+'.png','image/png'];
  assets['/sidebar.js']=['sidebar.js','text/javascript'];
  const app=http.createServer((req,res)=>{
    const h=req.headers;
    function end(code,body=''){res.statusCode=code;res.end(body)}
    if(req.method!=='GET'||h.host!==host||(req.url!=='/'&&h.origin&&h.origin!==url)||(req.url!=='/'&&h['sec-fetch-site']&& !['none','same-origin'].includes(h['sec-fetch-site'])))return end(403);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    try{
      if(req.url==='/ping'){last=Date.now();return end(200,'snow-sidebar-v1')}
      if(req.url==='/data'){
        if(h['x-codex-pulse']!=='1')return end(403);
        last=Date.now();
        if(last-stamp>1200){data=JSON.stringify(meter());stamp=last}
        res.setHeader('Content-Type','application/json; charset=utf-8');
        return end(200,data);
      }
      if(!Object.hasOwn(assets,req.url))return end(404);
      const [f,type]=assets[req.url];
      res.setHeader('Content-Type',type+'; charset=utf-8');
      end(200,fs.readFileSync(path.join(__dirname,f)));
    }catch{end(500,'Unavailable')}
  });
  const timer=setInterval(()=>{if(Date.now()-last>900000)app.close()},15000);
  timer.unref();app.on('close',()=>clearInterval(timer));
  return app;
}
if(require.main===module){
  const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex');
  const show=()=>{console.log(url);};
  const app=server(home);
  app.on('error',async e=>{
    if(e.code==='EADDRINUSE'){
      try{const r=await fetch(url+'/ping',{redirect:'error',signal:AbortSignal.timeout(1500)});
        if(await r.text()==='snow-sidebar-v1')return show();
      }catch{}
    }
    console.error('Sidebar could not start:',e.code);process.exitCode=1;
  });
  app.listen(port,'127.0.0.1',show);
}
module.exports={server,port};
