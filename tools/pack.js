// build.js çıktısını (data/ parçaları) tek bir HTML'e gömer.  Kullanım: node pack.js <out_dizini> <hedef.html>
const fs=require('fs'),zlib=require('zlib'),path=require('path');
const D=path.resolve(process.argv[2],'data'), TARGET=path.resolve(process.argv[3]);
global.window={}; require(path.join(D,'index.js')); const I=window.__INDEX;
const stages=[],stIdx={},seasons=[],seIdx={}; const si=(s,a,m)=>{if(m[s]==null){m[s]=a.length;a.push(s)}return m[s]};
const lines=[];
for(const f of fs.readdirSync(path.join(D,'c'))) require(path.join(D,'c',f));
for(const [key,rows] of Object.entries(window.__C)){
  const sx=si(key.slice(key.indexOf('_')+1),seasons,seIdx);
  for(const r of rows) lines.push([r[0].replace(/-/g,''),r[1],r[2],r[3],r[4],r[5],si(r[6]||'',stages,stIdx),sx].join(','));
}
if(lines.length<300000){console.error('Hata: beklenenden az maç ('+lines.length+'). Yayın iptal.');process.exit(1)}
const raw=Buffer.from(JSON.stringify({comps:I.comps,teams:I.teams,stages,seasons})+'\n'+lines.join('\n'),'utf8');
const blob=zlib.gzipSync(raw,{level:9}).toString('base64');
const built=new Date().toLocaleString('tr-TR',{timeZone:'Europe/Istanbul',dateStyle:'long',timeStyle:'short'});
let html=fs.readFileSync(path.join(__dirname,'..','src','template.html'),'utf8');
if(!html.includes('@@BLOB@@')||!html.includes('@@BUILT@@')){console.error('Şablonda yer tutucu yok');process.exit(1)}
let xp='[]'; try{ if(process.argv[4]){ const a=JSON.parse(fs.readFileSync(path.resolve(process.argv[4]),'utf8')); if(Array.isArray(a)&&a.length>100) xp=JSON.stringify(a).replace(/</g,'\\u003c'); } }catch(e){ console.log('players.json okunamadı:',e.message) }
html=html.replace('@@BUILT@@',()=>built).replace('@@BLOB@@',()=>blob).replace('@@PLAYERS@@',()=>xp);
fs.mkdirSync(path.dirname(TARGET),{recursive:true}); fs.writeFileSync(TARGET,html);
console.log('ek futbolcu',JSON.parse(xp).length,'| maç',lines.length,'| html MB',(fs.statSync(TARGET).size/1e6).toFixed(1),'| derleme',built);
