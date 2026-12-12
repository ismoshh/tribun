// goal-api.com – Süper Lig, Avrupa Ligi, Konferans Ligi biten maçları (alan adları dokümanda yok; tahmini eşleme + günlüğe örnek döker).
// Kullanım: GOAL_API_TOKEN=... node fetch_goalapi.js <hedef.json>
const fs = require('fs');
const TOKEN = process.env.GOAL_API_TOKEN, OUT = process.argv[2] || 'live3.json', BASE = 'https://api.goal-api.com/v1';
const WANT = [
  ['Türkiye · Süper Lig', /s[uü]per\s*lig|super lig/i, /turk|türk/i],
  ['UEFA Avrupa Ligi', /europa league/i, null],
  ['UEFA Konferans Ligi', /conference league/i, null]
];
const BAD = /women|kad[ıi]n|u\s?-?(17|18|19|20|21|23)|youth|reserve|cup|kupa|1\.?\s*lig|2\.?\s*lig|qualif|play-?off/i;
const hdr = { Authorization: 'Bearer ' + TOKEN, Accept: 'application/json' };
async function get(path){
  const r = await fetch(BASE + path, { headers: hdr });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0,150));
  return r.json();
}
const arr = j => Array.isArray(j) ? j : Array.isArray(j && j.data) ? j.data : Array.isArray(j && j.data && j.data.items) ? j.data.items : [];
async function all(path){
  const out = []; let off = 0;
  for (let i = 0; i < 40; i++){
    const j = await get(path + (path.includes('?') ? '&' : '?') + `limit=100&offset=${off}`);
    const a = arr(j); out.push(...a);
    if (!(j.pagination && j.pagination.hasMore) || !a.length) break;
    off += 100;
  }
  return out;
}
const pick = (o, ...ks) => { for (const k of ks){ const v = k.split('.').reduce((x,p)=>x==null?x:x[p], o); if (v !== undefined && v !== null) return v; } };
// Alan adları dokümanda yok: anahtar adından bulunur (ör. homeTeamName, homeScore/homeGoals...).
function findKey(m, re, bad){ return Object.keys(m).find(k => re.test(k) && !(bad && bad.test(k)) && m[k] !== null && m[k] !== '' && !isNaN(+m[k])); }
const NOT_FT = /half|ht|pen|extra|et$|agg|1st|2nd|first|second/i;
function mapMatch(m, name, label, minDate){
  const home = pick(m,'homeTeamName','homeTeam.name','home.name'), away = pick(m,'awayTeamName','awayTeam.name','away.name');
  const hk = findKey(m, /^home.*(score|goal)|^(score|goals?).*home|^ft.*home|^home.*ft/i, NOT_FT), ak = findKey(m, /^away.*(score|goal)|^(score|goals?).*away|^ft.*away|^away.*ft/i, NOT_FT);
  const d = String(pick(m,'kickoffUtc','matchDate') || '').slice(0,10);
  if (typeof home !== 'string' || typeof away !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(d) || d < minDate) return null;
  if (String(m.leagueYear || '').slice(0,4) !== label.slice(0,4)) return null;
  if (String(m.matchStatus || '').toUpperCase() !== 'FINISHED' || !hk || !ak) return null;
  const rk = Object.keys(m).find(k => /round|matchday|week/i.test(k) && m[k] != null && m[k] !== '');
  const round = rk ? String(m[rk]) : '', n = (round.match(/(\d+)\s*$/) || [])[1];
  const stage = /^UEFA /.test(name) ? (n ? 'league stage · Matchday ' + n : '') : (n ? n + '. hafta' : '');
  return { date: d, home, away, hs: +m[hk], as: +m[ak], comp: name, stage, season: label };
}
async function main(){
  if (!TOKEN){ fs.writeFileSync(OUT,'[]'); console.log('GOAL_API_TOKEN yok; atlandı.'); return; }
  const now = new Date(), y = now.getUTCFullYear(), start = now.getUTCMonth() + 1 >= 7 ? y : y - 1;
  const label = `${start}-${String((start + 1) % 100).padStart(2,'0')}`, minDate = `${start}-07-01`;
  let leagues = [];
  try { leagues = await all('/leagues'); console.log('Lig sayısı:', leagues.length, '| örnek:', JSON.stringify(leagues[0]).slice(0,300)); }
  catch (e) { console.log('/leagues başarısız:', e.message); fs.writeFileSync(OUT,'[]'); return; }
  const rows = [];
  for (const [name, re, countryRe] of WANT){
    const cands = leagues.filter(l => { const n = String(pick(l,'name','leagueName') || ''), c = String(pick(l,'country.name','country','countryName') || '');
      return re.test(n) && !BAD.test(n) && (!countryRe || countryRe.test(c + ' ' + n)); });
    console.log(name, '→ adaylar:', cands.slice(0,4).map(l => `${l.id}:${pick(l,'name','leagueName')}`).join(' | ') || 'YOK');
    if (!cands.length) continue;
    try {
      const res = await all(`/results/league/${cands[0].id}`);
      if (res[0]) console.log(name, 'alanlar:', Object.keys(res[0]).join(','), '| skor/tur alanları:', Object.keys(res[0]).filter(k=>/score|goal|round|week|ft|home|away/i.test(k)&&!/Id|Name|Logo/i.test(k)).map(k=>k+'='+res[0][k]).join(' '));
      const mapped = res.map(m => mapMatch(m, name, label, minDate)).filter(Boolean);
      rows.push(...mapped);
      console.log(`${name}: ${res.length} ham, ${mapped.length} eşlendi, en yeni ${mapped.map(x=>x.date).sort().pop() || '-'}`);
    } catch (e) { console.log(name, 'atlandı:', e.message); }
  }
  fs.writeFileSync(OUT, JSON.stringify(rows));
  console.log('Toplam', rows.length, 'maç');
}
if (require.main === module) main(); else module.exports = { mapMatch };
