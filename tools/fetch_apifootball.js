// API-Football (api-sports.io, ücretsiz plan) – Süper Lig, Avrupa Ligi, Konferans Ligi biten maçları.
// Kullanım: API_FOOTBALL_TOKEN=... node fetch_apifootball.js <hedef.json>
const fs = require('fs');
const TOKEN = process.env.API_FOOTBALL_TOKEN, OUT = process.argv[2] || 'live2.json';
const COMPS = [[203,'Türkiye · Süper Lig'],[3,'UEFA Avrupa Ligi'],[848,'UEFA Konferans Ligi']];
const DONE = new Set(['FT','AET','PEN']);
function stageOf(round, name){
  const n = (round.match(/(\d+)\s*$/) || [])[1];
  if (/^UEFA /.test(name)) return /league stage/i.test(round) && n ? 'league stage · Matchday ' + n : round.toLowerCase();
  return n && /regular season/i.test(round) ? n + '. hafta' : round;
}
function mapFx(f, name, label){
  const ft = (f.score && f.score.fulltime) || {};              // 90 dk skoru
  if (!f.fixture || !DONE.has(f.fixture.status && f.fixture.status.short)) return null;
  if (!Number.isInteger(ft.home) || !Number.isInteger(ft.away)) return null;
  if (!f.teams || !f.teams.home.name || !f.teams.away.name || !f.fixture.date) return null;
  return { date: f.fixture.date.slice(0,10), home: f.teams.home.name, away: f.teams.away.name, hs: ft.home, as: ft.away,
           comp: name, stage: stageOf((f.league && f.league.round) || '', name), season: label };
}
async function main(){
  if (!TOKEN){ fs.writeFileSync(OUT,'[]'); console.log('API_FOOTBALL_TOKEN yok; atlandı.'); return; }
  const now = new Date(), y = now.getUTCFullYear(), start = now.getUTCMonth() + 1 >= 7 ? y : y - 1;
  const label = `${start}-${String((start + 1) % 100).padStart(2,'0')}`;
  const all = []; let ok = 0;
  for (const [id, name] of COMPS){
    try {
      const r = await fetch(`https://v3.football.api-sports.io/fixtures?league=${id}&season=${start}`, { headers: { 'x-apisports-key': TOKEN } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const errs = Array.isArray(j.errors) ? j.errors.join(' ') : Object.values(j.errors || {}).join(' ');
      if (errs) throw new Error(errs.slice(0,200));
      const rows = (j.response || []).map(f => mapFx(f, name, label)).filter(Boolean);
      all.push(...rows); ok++;
      console.log(`${name}: ${rows.length} maç, en yeni ${rows.map(x=>x.date).sort().pop() || '-'}`);
    } catch (e) { console.log(`${name}: atlandı (${e.message})`); }
    await new Promise(r => setTimeout(r, 7000));   // ücretsiz plan: dakikada 10 istek
  }
  fs.writeFileSync(OUT, JSON.stringify(all));
  console.log(`Toplam ${all.length} maç, ${ok}/${COMPS.length} turnuva.`);
}
if (require.main === module) main(); else module.exports = { mapFx };
