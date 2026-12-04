// football-data.org'dan (ücretsiz plan) güncel sezonun biten maçlarını çeker.
// Kullanım: FOOTBALL_DATA_TOKEN=... node fetch_live.js <hedef.json>
const fs = require('fs');
const TOKEN = process.env.FOOTBALL_DATA_TOKEN, OUT = process.argv[2] || 'live.json';
// kod, build.js'teki turnuva adı, sezon biçimi (eu: 2026-27, cal: 2026)
const COMPS = [
  ['CL','UEFA Şampiyonlar Ligi','eu'], ['PL','İngiltere · Premier Lig','eu'], ['PD','İspanya · La Liga','eu'],
  ['BL1','Almanya · Bundesliga','eu'], ['SA','İtalya · Serie A','eu'], ['FL1','Fransa · Ligue 1','eu'],
  ['DED','Hollanda · Eredivisie','eu'], ['PPL','Portekiz · Primeira Liga','eu'], ['ELC','İngiltere · Championship','eu'],
  ['BSA','Brezilya · Série A','cal']
];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function stageOf(m, name){
  if (!/^UEFA /.test(name)) return '';
  const s = (m.stage || '').replace(/_/g,' ').toLowerCase();
  return s + (m.matchday ? ' · Matchday ' + m.matchday : '');
}
function mapMatch(m, name, label){
  const sc = m.score || {}, ft = sc.regularTime || sc.fullTime || {};   // 90 dk skoru (uzatma varsa regularTime)
  if (m.status !== 'FINISHED' || !Number.isInteger(ft.home) || !Number.isInteger(ft.away)) return null;
  if (!m.homeTeam || !m.awayTeam || !m.homeTeam.name || !m.awayTeam.name || !m.utcDate) return null;
  return { date: m.utcDate.slice(0,10), home: m.homeTeam.name, away: m.awayTeam.name, hs: ft.home, as: ft.away, comp: name, stage: stageOf(m, name), season: label };
}
async function get(url){
  for (let t = 0; t < 3; t++){
    const r = await fetch(url, { headers: { 'X-Auth-Token': TOKEN } });
    if (r.status === 429){ await sleep(((+r.headers.get('retry-after')) || 60) * 1000 + 2000); continue; }
    if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0,120));
    return r.json();
  }
  throw new Error('429: hız sınırı aşıldı');
}
async function main(){
  if (!TOKEN){ fs.writeFileSync(OUT,'[]'); console.log('FOOTBALL_DATA_TOKEN yok; canlı veri atlandı.'); return; }
  const now = new Date(), y = now.getUTCFullYear(), euStart = now.getUTCMonth() + 1 >= 7 ? y : y - 1;
  const all = []; let ok = 0;
  for (const [code, name, kind] of COMPS){
    const start = kind === 'eu' ? euStart : y;
    const label = kind === 'eu' ? `${start}-${String((start + 1) % 100).padStart(2,'0')}` : String(start);
    try {
      const j = await get(`https://api.football-data.org/v4/competitions/${code}/matches?season=${start}&status=FINISHED`);
      const rows = (j.matches || []).map(m => mapMatch(m, name, label)).filter(Boolean);
      all.push(...rows); ok++;
      console.log(`${code}: ${rows.length} maç (${label}), en yeni ${rows.map(r=>r.date).sort().pop() || '-'}`);
    } catch (e) { console.log(`${code}: atlandı (${e.message})`); }
    await sleep(7000);   // ücretsiz plan: dakikada 10 istek
  }
  fs.writeFileSync(OUT, JSON.stringify(all));
  console.log(`Toplam ${all.length} maç, ${ok}/${COMPS.length} turnuva başarılı.`);
  if (!ok) process.exit(1);
}
if (require.main === module) main(); else module.exports = { mapMatch };
