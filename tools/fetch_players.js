// Wikidata (CC0) – ünlü futbolcuların ülke, pozisyon, doğum yılı ve kulüp geçmişi. Çıktı: ["Ad|Ülke|Poz|Yıl|kulüp1;kulüp2", ...]
// Kullanım: node fetch_players.js <hedef.json>   (internet gerekir; GitHub Actions'ta çalışır)
const fs = require('fs');
const OUT = process.argv[2] || 'players.json';
const EP = 'https://query.wikidata.org/sparql';
const UA = 'TribunBot/1.0 (https://github.com/ismoshh/tribun; football match diary)';
const TIERS = [[100, 100000], [80, 100], [70, 80], [60, 70], [55, 60], [50, 55], [45, 50], [40, 45], [35, 40], [30, 35]];   // sitelinks sayısına göre (ünlülük ölçüsü)
const TR = { 'United Kingdom':'İngiltere','England':'İngiltere','Scotland':'İskoçya','Wales':'Galler','Northern Ireland':'K. İrlanda','Republic of Ireland':'İrlanda','Ireland':'İrlanda','Germany':'Almanya','Spain':'İspanya','Italy':'İtalya','France':'Fransa','Netherlands':'Hollanda','Kingdom of the Netherlands':'Hollanda','Portugal':'Portekiz','Belgium':'Belçika','Brazil':'Brezilya','Argentina':'Arjantin','Uruguay':'Uruguay','Chile':'Şili','Colombia':'Kolombiya','Mexico':'Meksika','United States of America':'ABD','United States':'ABD','Canada':'Kanada','Turkey':'Türkiye','Croatia':'Hırvatistan','Serbia':'Sırbistan','Bosnia and Herzegovina':'Bosna-Hersek','Slovenia':'Slovenya','Switzerland':'İsviçre','Austria':'Avusturya','Sweden':'İsveç','Norway':'Norveç','Denmark':'Danimarka','Finland':'Finlandiya','Poland':'Polonya','Czech Republic':'Çekya','Czechia':'Çekya','Slovakia':'Slovakya','Hungary':'Macaristan','Romania':'Romanya','Bulgaria':'Bulgaristan','Greece':'Yunanistan','Ukraine':'Ukrayna','Russia':'Rusya','Georgia':'Gürcistan','Armenia':'Ermenistan','Egypt':'Mısır','Morocco':'Fas','Algeria':'Cezayir','Tunisia':'Tunus','Nigeria':'Nijerya','Ghana':'Gana','Senegal':'Senegal',"Ivory Coast":'Fildişi Sahili',"Côte d'Ivoire":'Fildişi Sahili','Cameroon':'Kamerun','Mali':'Mali','Guinea':'Gine','Gabon':'Gabon','Togo':'Togo','South Korea':'Güney Kore','Japan':'Japonya','Australia':'Avustralya','Iran':'İran','Saudi Arabia':'Suudi Arabistan','Ecuador':'Ekvador','Peru':'Peru','Paraguay':'Paraguay','Venezuela':'Venezuela','Costa Rica':'Kosta Rika','Jamaica':'Jamaika','Albania':'Arnavutluk','Kosovo':'Kosova','North Macedonia':'K. Makedonya','Montenegro':'Karadağ','Iceland':'İzlanda','Israel':'İsrail','Morocco ':'Fas' };
const COUNTRY = c => TR[c] || c;
function posOf(l){ l = (l||'').toLowerCase();
  if (/goalkeeper/.test(l)) return 'Kaleci';
  if (/back|defen|sweeper|stopper/.test(l)) return 'Defans';
  if (/midfield|playmaker/.test(l)) return 'Orta saha';
  if (/forward|striker|winger|attack/.test(l)) return 'Forvet';
  return ''; }
const YOUTH = /( B| II| III| IV| Castilla| Reserves?| Youth| Academy| Primavera| Juvenil| Atlètic| Jong)$|\bU-?\d{2}\b/i;
function cleanClub(c){
  let t = c.replace(/\./g,'').trim().split(/\s+/);
  const drop = /^(FC|CF|AFC|SC|AC|SSC|CA|CD|UD|SD|RCD|AS|SV|VfL|VfB|TSG|SK|JK|FK)$/i;
  while (t.length>1 && drop.test(t[0]) && !/^(AS|SV|VfL|VfB|TSG)$/i.test(t[0])) t.shift();
  while (t.length>1 && /^(FC|CF|AFC|SC|SK|JK|FK|BK|IF)$/i.test(t[t.length-1])) t.pop();
  let s = t.join(' ');
  const A = { 'Bayern Munich':'Bayern Münih','Internazionale':'Inter','Inter Milan':'Inter','Atlético de Madrid':'Atlético Madrid','Tottenham Hotspur':'Tottenham','Wolverhampton Wanderers':'Wolverhampton','Olympique Lyonnais':'Lyon','Olympique de Marseille':'Marseille','Sporting CP':'Sporting','SL Benfica':'Benfica','Paris Saint-Germain':'Paris Saint-Germain','Bayer 04 Leverkusen':'Bayer Leverkusen','Borussia Dortmund':'Borussia Dortmund','Real Sociedad de Fútbol':'Real Sociedad','Newcastle United':'Newcastle United','PSV Eindhoven':'PSV','Ajax Amsterdam':'Ajax','Galatasaray':'Galatasaray','Fenerbahçe':'Fenerbahçe','Beşiktaş':'Beşiktaş' };
  return A[s] || s; }
async function sparql(q){
  for (let t = 0; t < 3; t++){
    try {
      const r = await fetch(EP + '?format=json&query=' + encodeURIComponent(q), { headers: { 'User-Agent': UA, 'Accept': 'application/sparql-results+json' }, signal: AbortSignal.timeout(60000) });
      if (r.status === 429 || r.status >= 500){ await new Promise(s => setTimeout(s, 15000 * (t+1))); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0,120));
      return JSON.parse(await r.text()).results.bindings;
    } catch (e) { if (t === 2) throw e; await new Promise(s => setTimeout(s, 10000)); }
  }
}
const EN = (v, f) => `?${v} rdfs:label ?${f} . FILTER(LANG(?${f}) = "en")`;
const qPlayers = (lo,hi) => `SELECT ?p ?pLabel ?citLabel ?posLabel ?dob ?sl WHERE { ?p wdt:P106 wd:Q937857; wdt:P569 ?dob; wikibase:sitelinks ?sl . FILTER(?sl >= ${lo} && ?sl < ${hi}) ${EN('p','pLabel')} OPTIONAL { ?p wdt:P27 ?cit . ${EN('cit','citLabel')} } OPTIONAL { ?p wdt:P413 ?pos . ${EN('pos','posLabel')} } }`;
const qClubs = (lo,hi) => `SELECT ?p ?clubLabel ?start WHERE { ?p wdt:P106 wd:Q937857; wikibase:sitelinks ?sl . FILTER(?sl >= ${lo} && ?sl < ${hi}) ?p p:P54 ?st . ?st ps:P54 ?club . FILTER NOT EXISTS { ?club wdt:P31 wd:Q6979593 } ${EN('club','clubLabel')} OPTIONAL { ?st pq:P580 ?start } }`;
const id = u => u.value.split('/').pop();
function assemble(pRows, cRows){
  const P = new Map();
  for (const r of pRows){
    const k = id(r.p), name = r.pLabel && r.pLabel.value; if (!name || /^Q\d+$/.test(name)) continue;
    const o = P.get(k) || { name, cit: '', pos: '', y: 0, sl: 0 };
    if (!o.cit && r.citLabel) o.cit = r.citLabel.value;
    if (!o.pos && r.posLabel) o.pos = posOf(r.posLabel.value) || '';
    else if (r.posLabel && !o.pos) o.pos = posOf(r.posLabel.value);
    if (r.dob) o.y = +String(r.dob.value).slice(0, String(r.dob.value).startsWith('-') ? 5 : 4);
    o.sl = +r.sl.value; P.set(k, o);
  }
  const C = new Map();
  for (const r of cRows){
    const k = id(r.p); if (!P.has(k) || !r.clubLabel) continue;
    const raw = r.clubLabel.value; if (/^Q\d+$/.test(raw) || YOUTH.test(raw)) continue;
    const arr = C.get(k) || []; arr.push([r.start ? r.start.value.slice(0,10) : '9999', cleanClub(raw)]); C.set(k, arr);
  }
  const out = [];
  for (const [k, o] of P){
    if (!o.y || o.y < 1920 || o.y > 2012 || !o.cit) continue;
    const clubs = []; for (const [, c] of (C.get(k) || []).sort((a,b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) if (c && !clubs.includes(c)) clubs.push(c);
    if (!clubs.length) continue;
    out.push(`${o.name}|${COUNTRY(o.cit)}|${o.pos || 'Orta saha'}|${o.y}|${clubs.join(';')}`);
  }
  return out;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DEADLINE = Date.now() + 200000;   // 200 sn sonra kalan dilimler atlanır, eldekiyle devam
async function band(lo, hi, P, C, depth = 0){
  if (Date.now() > DEADLINE){ console.log(`sitelinks ${lo}-${hi}: süre doldu, atlandı`); return 0; }
  try {
    const a = await sparql(qPlayers(lo, hi)); await sleep(2000);
    const b = await sparql(qClubs(lo, hi)); P.push(...a); C.push(...b);
    console.log(`sitelinks ${lo}-${hi}: ${a.length} oyuncu satırı, ${b.length} kulüp satırı`); await sleep(2000); return 1;
  } catch (e) {
    console.log(`sitelinks ${lo}-${hi}: hata (${String(e.message).slice(0,90)})`);
    if (hi - lo <= 1 || depth >= 4) return 0;
    const mid = hi > 1000 ? 150 : Math.floor((lo + hi) / 2);
    console.log(`  → ${lo}-${mid} ve ${mid}-${hi} olarak bölünüyor`);
    return (await band(lo, mid, P, C, depth + 1)) + (await band(mid, hi, P, C, depth + 1));
  }
}
async function main(){
  const P = [], C = []; let ok = 0;
  for (const [lo, hi] of TIERS) ok += await band(lo, hi, P, C);
  const out = ok ? assemble(P, C) : [];
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log('Toplam', out.length, 'futbolcu |', ok, 'dilim başarılı | örnek:', out[0] || '-');
}
if (require.main === module) main(); else module.exports = { assemble, cleanClub, posOf };
