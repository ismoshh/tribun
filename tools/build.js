// Açık (CC0) futbol verilerini tek şemaya çevirir ve file:// ile çalışan .js parçalarına böler.
// Kullanım: node build.js <dl_dizini> <çıktı_dizini>
const fs = require('fs'), path = require('path');
const DL = process.argv[2], OUT = process.argv[3];
const TODAY = new Date().toISOString().slice(0,10);
const MON = {Jan:1,Feb:2,Mar:3,Apr:4,May:5,Jun:6,Jul:7,Aug:8,Sep:9,Oct:10,Nov:11,Dec:12};
const pad = n => String(n).padStart(2,'0');
const ymd = (y,m,d) => `${y}-${pad(m)}-${pad(d)}`;
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ı/g,'i').replace(/ø/g,'o').replace(/ß/g,'ss').replace(/đ/g,'d');

/* ---------- takım adı normalizasyonu ---------- */
const ALIAS = {
 'man united':'manchester united','man city':'manchester city',"nott'm forest":'nottingham forest','sheffield weds':'sheffield wednesday',
 'wolves':'wolverhampton wanderers','west brom':'west bromwich albion','spurs':'tottenham hotspur','tottenham':'tottenham hotspur',
 'leeds':'leeds united','newcastle':'newcastle united','west ham':'west ham united','leicester':'leicester city','norwich':'norwich city',
 'ath madrid':'atletico madrid','ath bilbao':'athletic bilbao','athletic club':'athletic bilbao','sociedad':'real sociedad','betis':'real betis','celta':'celta vigo',
 'vallecano':'rayo vallecano','espanol':'espanyol','la coruna':'deportivo la coruna','sp gijon':'sporting gijon','alaves':'deportivo alaves',
 "m'gladbach":'borussia monchengladbach','dortmund':'borussia dortmund','leverkusen':'bayer leverkusen','bayern munich':'bayern munchen','bayern munchen':'bayern munchen',
 'fc koln':'koln','köln':'koln','ein frankfurt':'eintracht frankfurt','hertha':'hertha bsc','schalke 04':'schalke','stuttgart':'vfb stuttgart','hamburg':'hamburger sv',
 'werder bremen':'werder bremen','munich 1860':'1860 munchen','wolfsburg':'vfl wolfsburg','mainz':'mainz 05','freiburg':'sc freiburg','hoffenheim':'tsg hoffenheim',
 'paris sg':'paris saint-germain','psg':'paris saint-germain','st etienne':'saint-etienne','marseille':'olympique marseille','lyon':'olympique lyon','monaco':'as monaco',
 'inter':'internazionale','inter milan':'internazionale','milan':'ac milan','roma':'as roma','lazio':'lazio','napoli':'napoli','juventus':'juventus',
 'sp lisbon':'sporting cp','sporting lisbon':'sporting cp','sp braga':'braga','benfica':'benfica','porto':'porto','guimaraes':'vitoria guimaraes',
 'buyuksehyr':'istanbul basaksehir','basaksehir':'istanbul basaksehir','istanbul bb':'istanbul basaksehir','fenerbahce':'fenerbahce','besiktas':'besiktas','galatasaray':'galatasaray',
 'trabzonspor':'trabzonspor','ankaragucu':'mke ankaragucu','gaziantep':'gaziantepspor','kayserispor':'kayserispor','bursaspor':'bursaspor','sivasspor':'sivasspor',
 'ajax':'ajax','psv eindhoven':'psv','psv':'psv','feyenoord':'feyenoord','celtic':'celtic','rangers':'rangers','olympiakos piraeus':'olympiacos','olympiakos':'olympiacos',
 'dynamo kyiv':'dinamo kiev','dyn kyiv':'dinamo kiev','spartak moskva':'spartak moscow','cska moskva':'cska moscow','lokomotiv moskva':'lokomotiv moscow',
 'club brugge kv':'club brugge','rsc anderlecht':'anderlecht','fc kobenhavn':'copenhagen','kobenhavn':'copenhagen','salzburg':'red bull salzburg','fc salzburg':'red bull salzburg'
};
const STOP = new Set(['fc','afc','cf','sc','ac','as','ssc','fk','sk','sv','vfb','vfl','tsg','rc','rcd','cd','ud','sd','ca','us','ss','ssd','acf','kv','rsc','bsc','1.','pfc','ifk','if','bk','nk','hnk','sl','cp','ks','fcsb','calcio','club','de','the']);
const nameCount = new Map(); // key -> Map(name->count)
function clean(raw){
  let s = raw.replace(/\s*›.*$/,'').replace(/\s*\([A-Z]{3}\)\s*$/,'').replace(/\s*\(\d+\)\s*$/,'').replace(/\s+/g,' ').trim();
  return s;
}
STOP.add('istanbul'); STOP.add('jk'); STOP.add('kobenhavn-');
Object.assign(ALIAS, {'internazionale milano':'internazionale','olympique lyonnais':'olympique lyon','olympique de marseille':'olympique marseille','as roma':'as roma',
  'fc internazionale milano':'internazionale','sporting clube de portugal':'sporting cp','sporting':'sporting cp','fc porto':'porto','sl benfica':'benfica','psv eindhoven':'psv',
  'atletico de madrid':'atletico madrid','club atletico de madrid':'atletico madrid','fc barcelona':'barcelona','borussia monchengladbach':'borussia monchengladbach'});
const strip = f => { const t = f.split(' ').filter(x => !STOP.has(x)); return t.length ? t.join(' ') : f; };
const norm = n => fold(n).toLowerCase().replace(/[.’'`]/g,'').replace(/[^a-z0-9 -]/g,' ').replace(/\s+/g,' ').trim();
const ALIASN = {}; for (const [a,b] of Object.entries(ALIAS)) ALIASN[strip(norm(a))] = strip(norm(b));
function keyOf(name){
  const k = strip(norm(name));
  return ALIASN[k] || k;
}
function teamKey(raw){
  const n = clean(raw); const k = keyOf(n);
  let m = nameCount.get(k); if(!m){m=new Map();nameCount.set(k,m)}
  m.set(n,(m.get(n)||0)+1);
  return k;
}
function displayName(k){
  const m = nameCount.get(k); let best=null,bs=-Infinity;
  for(const [n,c] of m){
    let sc = c + (/[^\x00-\x7f]/.test(n)?1000:0) + (n.length>=6?0.5:0);
    // kısaltmalı football-data adlarını (Man United) geriye it
    if (/^(Man |Nott'm|Sp |Ath |Ein |Paris SG|M'gladbach)/.test(n)) sc -= 5000;
    if (sc>bs){bs=sc;best=n}
  }
  return best.replace(/^(FC|AFC|SSC|AC|AS|SL|RC|CF|PFC|RCD)\s+/,'').replace(/\s+(FC|AFC|CF)$/,'').trim() || best;
}

/* ---------- maç havuzu ---------- */
const matches = new Map(); // dedup anahtarı -> kayıt
const comps = new Map(); // comp adı -> id
const compId = n => { if(!comps.has(n)) comps.set(n, comps.size); return comps.get(n); };
function add(date, h, a, hs, as, comp, stage, pri, season){
  if (date > TODAY) return;
  if (!date || !h || !a || h===a || isNaN(hs) || isNaN(as)) return;
  const k = `${date}|${h}|${a}`;
  const ex = matches.get(k);
  if (ex && ex.pri >= pri) return;
  matches.set(k, {date,h,a,hs,as,comp,stage:stage||'',pri,season:season||''});
}

/* ---------- 1) football-data.co.uk önbelleği (1993-94 → ) ---------- */
const LEAGUE = {
 'eng.1':'İngiltere · Premier Lig','eng.2':'İngiltere · Championship','eng.3':'İngiltere · League One','eng.4':'İngiltere · League Two','eng.5':'İngiltere · National League',
 'sco.1':'İskoçya · Premiership','sco.2':'İskoçya · Championship','sco.3':'İskoçya · League One','sco.4':'İskoçya · League Two',
 'de.1':'Almanya · Bundesliga','de.2':'Almanya · 2. Bundesliga','es.1':'İspanya · La Liga','es.2':'İspanya · Segunda','it.1':'İtalya · Serie A','it.2':'İtalya · Serie B',
 'fr.1':'Fransa · Ligue 1','fr.2':'Fransa · Ligue 2','nl.1':'Hollanda · Eredivisie','be.1':'Belçika · Pro Lig','pt.1':'Portekiz · Primeira Liga','tr.1':'Türkiye · Süper Lig','gr.1':'Yunanistan · Süper Lig',
 'ar.1':'Arjantin · Primera','us.1':'ABD · MLS','se.1':'İsveç · Allsvenskan','no.1':'Norveç · Eliteserien','jp.1':'Japonya · J1','ie.1':'İrlanda · Premier','fi.1':'Finlandiya · Veikkausliiga',
 'br.1':'Brezilya · Série A','ru.1':'Rusya · Premier','ro.1':'Romanya · Liga 1','pl.1':'Polonya · Ekstraklasa','mx.1':'Meksika · Liga MX','dk.1':'Danimarka · Superliga','ch.1':'İsviçre · Süper Lig',
 'at.1':'Avusturya · Bundesliga','cn.1':'Çin · Süper Lig'
};
function parseFdDate(s){ const m = s.match(/([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{4})/); return m ? ymd(+m[3],MON[m[1]],+m[2]) : null; }
function readCsv(file){
  const t = fs.readFileSync(file,'utf8').replace(/^﻿/,'').split(/\r?\n/); if(!t.length) return [];
  const rows=[]; for (let i=1;i<t.length;i++){ if(!t[i].trim()) continue; const c=[]; let cur='',q=false; for(const ch of t[i]){ if(ch==='"') q=!q; else if(ch===','&&!q){c.push(cur);cur=''} else cur+=ch } c.push(cur); rows.push(c) }
  return {head:t[0].split(',').map(x=>x.trim()), rows};
}
const FD = path.join(DL,'fc_turkey');
if (fs.existsSync(FD)) for (const sd of fs.readdirSync(FD)) {
  const dir = path.join(FD,sd); if(!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    const code = f.replace('.csv',''); if(!LEAGUE[code]) continue;
    const {head,rows} = readCsv(path.join(dir,f)); const iD=head.indexOf('Date'), i1=head.indexOf('Team 1'), iF=head.indexOf('FT'), i2=head.indexOf('Team 2'); if(iD<0||i1<0||iF<0||i2<0) continue;
    const cid = compId(LEAGUE[code]);
    for (const r of rows){ const sc=(r[iF]||'').match(/^(\d+)-(\d+)$/); if(!sc) continue; add(parseFdDate(r[iD]), teamKey(r[i1]), teamKey(r[i2]), +sc[1], +sc[2], cid, '', 1, sd); }
  }
}

/* ---------- 2) Football.TXT (openfootball) ---------- */
function parseTxt(file, defaultComp){
  const lines = fs.readFileSync(file,'utf8').split(/\r?\n/);
  let title = defaultComp, season = '', stage = '', year = null, lastMonth = 0, curDate = null, out = [], y0 = null, two = false;
  for (let ln of lines){
    if (/^=\s+/.test(ln)) { title = ln.replace(/^=\s+/,'').trim(); const sm = title.match(/(\d{4})(?:\/(\d{2,4}))?\s*$/); if (sm){ season = sm[2] ? `${sm[1]}-${sm[2].slice(-2)}` : sm[1]; title = title.replace(/\s*\d{4}(\/\d{2,4})?\s*$/,'').trim(); year = +sm[1]; y0 = +sm[1]; two = !!sm[2]; lastMonth = 0 } continue; }
    if (/^[▪»]\s*/.test(ln)) { stage = ln.replace(/^[▪»]\s*/,'').trim(); continue; }
    const dm = ln.match(/^\s*(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+([A-Z][a-z]{2})\s+(\d{1,2})(?:\s+(\d{4}))?\s*$/);
    if (dm){ const mo = MON[dm[1]]; let yy; if (dm[3]) yy = +dm[3]; else if (y0 == null) yy = year; else yy = two ? (mo >= 7 ? y0 : y0 + 1) : y0; lastMonth = mo; curDate = ymd(yy, mo, +dm[2]); continue; }
    if (!curDate) continue;
    let body = ln.replace(/^\s+\d{1,2}:\d{2}\s+/,'').replace(/^\s+/,''); if(!body||/^[#=]/.test(body)) continue;
    let h,a,hs,as, m;
    if ((m = body.match(/^(.+?)\s+v\s+(.+?)\s+(\d+)-(\d+)\b/))) { h=m[1]; a=m[2]; hs=+m[3]; as=+m[4]; }
    else if ((m = body.match(/^(.+?)\s{2,}(\d+)-(\d+)\b(?:\s*\([^)]*\))?[^A-Za-z]*\s{2,}(.+?)\s*$/))) { h=m[1]; a=m[4]; hs=+m[2]; as=+m[3]; }
    else continue;
    out.push({date:curDate,h,a,hs,as,comp:title,stage,season});
  }
  return out;
}
function walk(d, cb){ for(const f of fs.readdirSync(d)){ if(f==='.git') continue; const p=path.join(d,f); const s=fs.statSync(p); s.isDirectory()?walk(p,cb):cb(p) } }
const CN = [
 [/Champions League|Champion Clubs|European Cup/i,'UEFA Şampiyonlar Ligi'],[/Europa League/i,'UEFA Avrupa Ligi'],[/Conference League/i,'UEFA Konferans Ligi'],
 [/^English Premier League/i,'İngiltere · Premier Lig'],[/^English (Championship|Division One)$/i,'İngiltere · Championship'],[/^English (League One|Division Two)$/i,'İngiltere · League One'],
 [/^English (League Two|Division Three)$/i,'İngiltere · League Two'],[/^English National League/i,'İngiltere · National League'],[/EFL Cup|League Cup/i,'İngiltere · Lig Kupası'],[/FA Cup/i,'İngiltere · FA Cup'],
 [/^(Deutsche )?(Bundesliga|1\. Bundesliga)$/i,'Almanya · Bundesliga'],[/2\. (Fu(ss|ß)ball-)?Bundesliga/i,'Almanya · 2. Bundesliga'],[/^3\. (Liga|Fu(ss|ß)ball-Liga)|Deutsche 3\. Liga/i,'Almanya · 3. Liga'],[/DFB/i,'Almanya · DFB-Pokal'],
 [/Primera Divisi|La Liga|^Spain Primera/i,'İspanya · La Liga'],[/Segunda/i,'İspanya · Segunda'],[/Copa del Rey/i,'İspanya · Copa del Rey'],
 [/^(Italian )?Serie A/i,'İtalya · Serie A'],[/Serie B/i,'İtalya · Serie B'],[/Coppa Italia/i,'İtalya · Coppa Italia'],
 [/Ligue 1/i,'Fransa · Ligue 1'],[/Ligue 2/i,'Fransa · Ligue 2'],[/Coupe de France/i,'Fransa · Coupe de France'],
 [/Super Lig|S(ü|u)per Lig/i,'Türkiye · Süper Lig'],[/Turkish 1\. Lig|1\. Lig/i,'Türkiye · 1. Lig'],[/T(ü|u)rkiye Kupas|Turkish Cup/i,'Türkiye · Türkiye Kupası'],
 [/Eredivisie/i,'Hollanda · Eredivisie'],[/Primeira Liga/i,'Portekiz · Primeira Liga'],[/Scottish Premiership|^Scotland.*Premiership/i,'İskoçya · Premiership'],[/Greek Super League|^Greece.*Super League/i,'Yunanistan · Süper Lig'],
 [/Swiss Super League|^Switzerland.*Super League/i,'İsviçre · Süper Lig']
];
const COMPNAME = n => { const x = fold(n).replace(/\s*\|\s*/g,' '); for (const [re,v] of CN) if (re.test(x)) return v; return n.replace(/\s*\|\s*/g,' · ').trim(); };
const TXT_ROOTS = ['england','deutschland','espana','italy','france','fc_champions-league'].map(x=>path.join(DL,x)).concat([path.join(DL,'europe','turkey')]);
for (const root of TXT_ROOTS) if (fs.existsSync(root)) walk(root, p=>{
  if(!p.endsWith('.txt') || /README|NOTES|SUMMARY/i.test(p)) return;
  if (/-full\.txt$/.test(p)) return;
  let rows; try { rows = parseTxt(p, ''); } catch(e){ return }
  for (const r of rows){
    const cn = COMPNAME(r.comp); const isUefa = /^UEFA /.test(cn);
    const qual = /Quali/i.test(r.comp) ? 'Eleme · ' : '';
    add(r.date, teamKey(r.h), teamKey(r.a), r.hs, r.as, compId(cn), isUefa ? qual + r.stage : '', 2, r.season);
  }
});

/* ---------- 3) Şampiyonlar Ligi / Avrupa Kupası 1955-2016 (footballcsv) ---------- */
const CLD = path.join(DL,'europe-champions-league');
if (fs.existsSync(CLD)) for (const sd of fs.readdirSync(CLD)){
  const f = path.join(CLD,sd,'champs.csv'); if(!fs.existsSync(f)) continue;
  const {head,rows} = readCsv(f); const ix = n=>head.indexOf(n);
  for (const r of rows){
    const dm = (r[ix('Date')]||'').match(/(\d{1,2})\s+([A-Z][a-z]{2})\s+(\d{4})/); if(!dm) continue;
    const sc = (r[ix('FT')]||'').match(/^(\d+)-(\d+)$/); if(!sc) continue;
    const stage = [r[ix('Stage')], r[ix('Round')]].filter(Boolean).join(' · ').replace(/ · Matchday \?/,'');
    add(ymd(+dm[3],MON[dm[2]],+dm[1]), teamKey(r[ix('Team 1')]), teamKey(r[ix('Team 2')]), +sc[1], +sc[2], compId('UEFA Şampiyonlar Ligi'), stage, 1, sd);
  }
}

/* ---------- 3b) Elle eklenen eksik maçlar (extras.csv: date,home,away,hs,as,competition,stage) ---------- */
const EX = path.join(__dirname,'extras.csv');
if (fs.existsSync(EX)) for (const l of fs.readFileSync(EX,'utf8').split(/\r?\n/).slice(1)) { if(!l.trim()) continue; const c=l.split(',');
  add(c[0], teamKey(c[1]), teamKey(c[2]), +c[3], +c[4], compId(c[5]), c.slice(6).join(',')||'', 9, ''); }

/* ---------- 4) Milli takımlar (hazırlık maçları HARİÇ) ---------- */
const INT = path.join(DL,'international_results','results.csv');
if (fs.existsSync(INT)) {
  const {head,rows} = readCsv(INT); const ix=n=>head.indexOf(n);
  for (const r of rows){
    if (/^Friendly$/i.test(r[ix('tournament')])) continue;
    add(r[ix('date')], 'nt:'+fold(r[ix('home_team')]).toLowerCase(), 'nt:'+fold(r[ix('away_team')]).toLowerCase(), +r[ix('home_score')], +r[ix('away_score')], compId('Milli · '+r[ix('tournament')]), '', 1);
    for (const k of ['home_team','away_team']){ const key='nt:'+fold(r[ix(k)]).toLowerCase(); let m=nameCount.get(key); if(!m){m=new Map();nameCount.set(key,m)} m.set(r[ix(k)],(m.get(r[ix(k)])||0)+1) }
  }
}

/* ---------- 5) Canlı veri (football-data.org, fetch_live.js çıktısı) – açık veriyi geçersiz kılar ---------- */
for (const LIVE of [path.join(DL,'live.json'), path.join(DL,'live2.json'), path.join(DL,'live3.json')]) if (fs.existsSync(LIVE)) {
  let n = 0; try { for (const r of JSON.parse(fs.readFileSync(LIVE,'utf8'))) { add(r.date, teamKey(r.home), teamKey(r.away), r.hs, r.as, compId(r.comp), r.stage||'', 5, r.season); n++; } } catch(e) { console.error(LIVE+' okunamadı:', e.message); }
  console.log('canlı veri satırı:', path.basename(LIVE), n);
}

/* ---------- çıktı ---------- */
const teamIds = new Map(); const teams = [];
const tid = k => { if(!teamIds.has(k)){ teamIds.set(k, teams.length); teams.push({k, n:0, y0:9999, y1:0}) } return teamIds.get(k) };
const list = [...matches.values()].sort((x,y)=> x.date<y.date?-1:x.date>y.date?1:0);
const compNames = [...comps.keys()];
const byTeam = new Map(), byCS = new Map();
for (const m of list){
  const h = tid(m.h), a = tid(m.a), y = +m.date.slice(0,4);
  const row = [m.date, h, a, m.hs, m.as, m.comp, m.stage];
  for (const t of [h,a]){ teams[t].n++; teams[t].y0=Math.min(teams[t].y0,y); teams[t].y1=Math.max(teams[t].y1,y); (byTeam.get(t)||byTeam.set(t,[]).get(t)).push(row) }
  const season = m.season || (compNames[m.comp].startsWith('Milli') ? String(y) : (m.date.slice(5,7) >= '07' ? y+'-'+pad((y+1)%100) : (y-1)+'-'+pad(y%100))); const ck = m.comp+'_'+season; (byCS.get(ck)||byCS.set(ck,[]).get(ck)).push(row);
}
fs.rmSync(OUT,{recursive:true,force:true}); fs.mkdirSync(path.join(OUT,'data','t'),{recursive:true}); fs.mkdirSync(path.join(OUT,'data','c'),{recursive:true});
const w = (f, js) => fs.writeFileSync(path.join(OUT,'data',f), js);
const names = teams.map(t=>displayName(t.k));
const compSeasons = {}; for (const ck of byCS.keys()){ const [c,s]=ck.split('_'); (compSeasons[c]=compSeasons[c]||[]).push(s) }
for (const c in compSeasons) compSeasons[c].sort().reverse();
w('index.js', 'window.__INDEX='+JSON.stringify({comps:compNames, compSeasons, teams: teams.map((t,i)=>[i,names[i],t.n,t.y0,t.y1])}));
for (const [t,rows] of byTeam) w(`t/${t}.js`, `(window.__T=window.__T||{})[${t}]=${JSON.stringify(rows)};`);
for (const [ck,rows] of byCS) w(`c/${ck}.js`, `(window.__C=window.__C||{})["${ck}"]=${JSON.stringify(rows)};`);
console.log(JSON.stringify({matches:list.length, teams:teams.length, comps:compNames.length, teamShards:byTeam.size, compShards:byCS.size}));
