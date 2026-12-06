'use strict';
const fs=require('fs'),path=require('path');
const root=__dirname,out=path.join(root,'dist');
fs.mkdirSync(path.join(out,'produtos'),{recursive:true});
for(const f of ['index.html','manifest.webmanifest','machine-3d.css','cover-cassino.css','capa-cassino-ipanema.png'])fs.copyFileSync(path.join(root,f),path.join(out,f));
const names=['01-diretos','02-lanches','03-especiais','04-espalhaveis','05-culinarios'];
const all=names.flatMap(n=>JSON.parse(fs.readFileSync(path.join(root,'catalogo',n+'.json'),'utf8')));
const entries=all.map(x=>{
 const name=x.name.replace(/\.png$/i,'').replace(/-v\d+(?=\b|$)/gi,'').replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();
 const premium=/parmes[aã]o|coalho/i.test(name+' '+x.sub);
 return {id:x.id,key:'p_'+x.id.replace(/[^a-zA-Z0-9]/g,''),name,group:x.group,sub:x.sub||null,points:premium?200:100,
 image:'/produtos/'+x.id+'.png',source:'https://drive.google.com/file/d/'+x.id+'/view'};
});
const unique=new Set(entries.map(x=>x.id));if(unique.size!==entries.length)throw Error('Duplicate product IDs');
fs.writeFileSync(path.join(out,'catalogo.json'),JSON.stringify(entries));
function sleep(ms){return new Promise(ok=>setTimeout(ok,ms))}
async function download(item){
 const target=path.join(out,'produtos',item.id+'.png');
 for(let attempt=0;attempt<3;attempt++){
  try{
   const url='https://drive.google.com/thumbnail?id='+encodeURIComponent(item.id)+'&sz=w420';
   const response=await fetch(url,{signal:AbortSignal.timeout(16000),headers:{'User-Agent':'Mozilla/5.0 (compatible; LSGGameStudio/1.0)'}});
   if(!response.ok)throw Error(String(response.status));
   const bytes=Buffer.from(await response.arrayBuffer());
   if(bytes.length<3000||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Not PNG');
   fs.writeFileSync(target,bytes);return null;
  }catch(e){if(attempt===2)return item.id+' '+e.message;await sleep(500+attempt*1250)}
 }
}
async function main(){
 const failures=[];let cursor=0,complete=0;
 const workers=Array.from({length:6},async()=>{
  while(cursor<entries.length){
   const e=entries[cursor++],error=await download(e);
   if(error)failures.push(error);else complete++;
  }
 });
 await Promise.all(workers);
 console.log('LSG Ipanema products imported:',complete,'/',entries.length);
 if(failures.length){console.error('Failed:',failures.join('; '));throw Error('Incomplete product import: '+failures.length+' images');}
}
main().catch(e=>{console.error(e);process.exitCode=1});