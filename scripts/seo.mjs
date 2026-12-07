// `node scripts/seo.mjs <route> '<json>' [<route> '<json>' …]` — SEO research while building a site
// (`_system-docs/totalum-sdk/seo.md`): each pair is one call to `/v1/seo/<route>` with this sandbox's key, run one after
// another, printed compact (the 12-month series, coordinates and tag maps dropped, long texts and lists cut) so the
// research costs few tokens, and Google's `google.com/goto?url=…` result links replaced by the page they open (so
// `page/analyze` gets the real URL). Needs no `totalum-sdk` update; billed in credits like the app's own calls.
import { pathToFileURL } from 'node:url';

// dev 2026-11-26: three calls printed 15.9 KB, over the agent's inline output, so it read them back from a file
const DROP = new Set([
  'monthlySearches',
  'social',
  'topTlds',
  'topCountries',
  'latitude',
  'longitude',
  'placeId',
  'cpc',
  'competition',
  'competitionLevel',
  'trend',
  'breadcrumb',
]);
/** The texts research reads (an AI answer, an AI Overview, a page section); any other string is a label. */
const LONG = new Set(['answer', 'text']);
const MAX_ITEMS = 25;

const cut = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);
/** The answer without what research does not need. */
export function compact(value, key = '') {
  if (typeof value === 'string') return cut(value, LONG.has(key) ? 1200 : 160);
  if (Array.isArray(value)) return value.slice(0, MAX_ITEMS).map((v) => compact(v, key));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k, v]) => !DROP.has(k) && v !== null && !(Array.isArray(v) && v.length === 0))
        .map(([k, v]) => [k, compact(v, k)]),
    );
  return value;
}

const GOTO = /^https:\/\/(www\.)?google\.com\/goto\?/;

/** Each `{ url }` that is a Google goto link becomes the page its redirect names (10 s for all; unresolved: kept). */
export async function resolveGoto(data, fetchImpl = fetch) {
  const found = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      if (typeof v.url === 'string' && GOTO.test(v.url)) found.push(v);
      Object.values(v).forEach(walk);
    }
  };
  walk(data);
  const signal = AbortSignal.timeout(10_000);
  await Promise.all(
    found.map(async (o) => {
      let u = o.url;
      for (let hop = 0; hop < 3 && GOTO.test(u); hop++) {
        const res = await fetchImpl(u, { redirect: 'manual', signal }).catch(() => null);
        const next = res?.headers.get('location');
        if (!next) return;
        u = new URL(next, u).href;
      }
      if (GOTO.test(u) || !/^https?:\/\//.test(u)) return;
      o.url = u;
      if ('domain' in o) o.domain = new URL(u).hostname;
    }),
  );
  return data;
}

async function main(args) {
  const key = process.env.TOTALUM_PROJECT_KEY;
  const api = process.env.TOTALUM_SDK_API_URL ?? 'https://sdk-api.totalum.app';
  if (!key) throw new Error('TOTALUM_PROJECT_KEY is not set');
  if (!args.length || args.length % 2)
    throw new Error(
      "usage: node scripts/seo.mjs <route> '<json>' … (routes: _system-docs/totalum-sdk/seo.md)",
    );
  let failed = 0;
  for (let i = 0; i < args.length; i += 2) {
    const route = args[i].replace(/^\/?(v1\/)?(seo\/)?/, '');
    let body;
    try {
      body = JSON.parse(args[i + 1]);
    } catch {
      console.log(`## ${route}: the second argument is not JSON`);
      failed++;
      continue;
    }
    const res = await fetch(`${api}/v1/seo/${route}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'x-totalum-env': 'dev' },
      body: JSON.stringify(body),
    }).catch((e) => ({ ok: false, status: 0, json: async () => ({ errors: { errorMessage: String(e) } }) }));
    const out = await res.json().catch(() => null);
    if (!res.ok || out?.errors) {
      const e = out?.errors ?? {};
      console.log(
        `## ${route} → ${String(e.errorCode ?? res.status)}: ${String(e.errorMessage ?? 'no answer')}`,
      );
      failed++;
      continue;
    }
    console.log(
      `## ${route} (${String(out.metadata?.credits ?? 0)} credits)\n${JSON.stringify(compact(await resolveGoto(out.data)))}`,
    );
  }
  return failed === args.length / 2 ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    },
  );
