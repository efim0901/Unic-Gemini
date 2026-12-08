/* Разбор OAI-PMH (oai_dc) и сопоставление записей библиотеки с предметами расписания. Без зависимостей. */
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
const decode = (s) => s.replace(/&(amp|lt|gt|quot|apos);/g, (m) => ENT[m]).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).trim();
const all = (xml, tag) => [...xml.matchAll(new RegExp(`<dc:${tag}[^>]*>([\\s\\S]*?)</dc:${tag}>`, 'g'))].map((m) => decode(m[1]));

export function parseOai(xml) {
  const records = [];
  for (const m of xml.matchAll(/<record>([\s\S]*?)<\/record>/g)) {
    const r = m[1];
    if (/<header[^>]*status="deleted"/.test(r)) continue;
    const ids = all(r, 'identifier');
    const uri = ids.find((i) => /\/handle\//.test(i));
    if (!uri) continue;
    records.push({
      handle: uri.replace(/^https?:\/\/[^/]+/, ''),
      title: all(r, 'title')[0] || '',
      authors: all(r, 'creator'),
      subjects: all(r, 'subject'),
      type: all(r, 'type')[0] || '',
      year: (all(r, 'date')[0] || '').slice(0, 4),
      sets: [...r.matchAll(/<setSpec>([^<]+)<\/setSpec>/g)].map((x) => x[1]),
    });
  }
  const t = xml.match(/<resumptionToken[^>]*>([^<]+)<\/resumptionToken>/);
  return { records, token: t ? decode(t[1]) : null };
}

/* ListSets: список наборов (setSpec + название) и токен следующей страницы. */
export function parseSets(xml) {
  const sets = [...xml.matchAll(/<set>\s*<setSpec>([^<]+)<\/setSpec>\s*<setName>([^<]*)<\/setName>/g)].map((m) => ({ spec: decode(m[1]), name: decode(m[2]) }));
  const t = xml.match(/<resumptionToken[^>]*>([^<]+)<\/resumptionToken>/);
  return { sets, token: t ? decode(t[1]) : null };
}

const STOP = new Set(['и', 'в', 'на', 'по', 'для', 'к', 'с', 'о', 'об', 'из', 'как', 'или', 'а']);
export const normalize = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/\([^)]*\)/g, ' ').replace(/[^a-zа-я0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
/* Основа слова: первые 5 букв, чтобы «программирование» и «програмирование» совпали по «прогр». */
export const stems = (s) => normalize(s).split(' ').filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 5));

const BOOKISH = /пособ|практикум|учебн|методич|конспект|лекци/i;

export function matchSubject(subject, records, limit = 8) {
  const need = [...new Set(stems(subject))];
  if (!need.length) return [];
  const scored = [];
  for (const rec of records) {
    const have = new Set(stems(`${rec.title} ${rec.subjects.join(' ')}`));
    const hit = need.filter((s) => have.has(s)).length;
    if (hit / need.length < (need.length === 1 ? 1 : 0.7)) continue;
    const score = hit / need.length + (BOOKISH.test(`${rec.type} ${rec.title}`) ? 0.5 : 0) + (+rec.year >= 2015 ? 0.1 : 0);
    scored.push({ rec, score });
  }
  return scored.sort((a, b) => b.score - a.score || +b.rec.year - +a.rec.year).slice(0, limit).map((x) => x.rec);
}