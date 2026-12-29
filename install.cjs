const fs=require('fs'),p=require('path'),os=require('os');
const src=p.join(__dirname,'skills','snow-sidebar'),dst=p.join(process.env.CODEX_HOME||p.join(os.homedir(),'.codex'),'skills','snow-sidebar');
const files=fs.readdirSync(src);
if(fs.existsSync(dst)&&fs.lstatSync(dst).isSymbolicLink())throw Error('Unexpected link');
for(const f of files){
 const t=p.join(dst,f);
 if(fs.existsSync(t)&&!fs.readFileSync(t).equals(fs.readFileSync(p.join(src,f))))throw Error('Already exists with different contents: '+f);
}
fs.mkdirSync(dst,{recursive:true});
for(const f of files)if(!fs.existsSync(p.join(dst,f)))fs.copyFileSync(p.join(src,f),p.join(dst,f),fs.constants.COPYFILE_EXCL);
console.log('Installed '+dst);
