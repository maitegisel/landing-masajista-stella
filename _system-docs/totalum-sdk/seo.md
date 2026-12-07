# SEO and AI-search research — `totalum.seo`

Built in, no key: what ranks on Google and what AI assistants (ChatGPT, Perplexity, Gemini, Claude) answer and cite,
keyword ideas with volume and difficulty, competitors, backlinks and an on-page analysis of any public page. Never
install another SEO API, scrape Google, or ask the user for an SEO tool's key. Never name where the data comes from.

Use it only when the request needs it: a site or pages that must rank or be found in AI answers, an app feature that
does SEO or writes content for search. Not for an app that needs no search traffic (an internal tool, a CRM, a
dashboard, a game): no research there.

**Places:** `country` (`es`, `us`) and `language` (`es`, `ca`, `en`) as ISO codes — the site's language and the market
it serves; `city` (`Barcelona`) on `serp.google`/`serp.maps` for a local business. `totalum.seo.locations()` lists them.

<!-- totalum-sdk:signatures seo -->
| Call | Returns |
|---|---|
| `totalum.seo.notifyChanged(urls)` | `{ accepted, indexNow: 'error' \| 'sent' \| 'skipped_no_custom_domain', sitemapsPinged }` |
| `totalum.seo.indexNowKey()` | `{ key, keyLocation }` |
| `totalum.seo.locations()` | `{ countries, languages }` |
| `totalum.seo.serp.google({ country, city?, language, keyword, depth?, device?: 'mobile' \| 'desktop' })` | `{ keyword, totalResults, organic, featuredSnippet, peopleAlsoAsk, relatedSearches, aiOverview, usage }` |
| `totalum.seo.serp.aiMode({ country, language, keyword, device?: 'mobile' \| 'desktop' })` | `{ sources, keyword, answer, usage }` |
| `totalum.seo.serp.maps({ country, city?, language, keyword, depth? })` | `{ keyword, results, usage }` |
| `totalum.seo.ai.answer({ country?, prompt, model?, platform?: 'claude' \| 'chatgpt' \| 'gemini' \| 'perplexity', webSearch? })` | `{ sources, model, platform: 'claude' \| 'chatgpt' \| 'gemini' \| 'perplexity', answer, citedDomains, searchQueries, usage }` |
| `totalum.seo.ai.chatgptSearch({ country, language, keyword })` | `{ sources, keyword, answer, searchQueries, searchResults, brands, usage }` |
| `totalum.seo.ai.mentions({ country, language, domain?, keyword?, platform?: 'chatgpt' \| 'google', limit?, view?: 'mentions' \| 'top-domains' \| 'top-pages' })` | `{ pages?, mentions?, totalCount, domains?, usage }` |
| `totalum.seo.ai.keywordVolume({ country, language, keywords })` | `{ keywords, usage }` |
| `totalum.seo.keywords.ideas({ country, language, keywords, limit? })` | `{ keywords, usage }` |
| `totalum.seo.keywords.related({ country, language, keyword, limit?, depth? })` | `{ keywords, usage }` |
| `totalum.seo.keywords.overview({ country, language, keywords })` | `{ keywords, usage }` |
| `totalum.seo.keywords.trends({ country?, language?, keywords, timeRange?: 'past_7_days' \| 'past_30_days' \| 'past_90_days' \| 'past_12_months' \| 'past_5_years' })` | `{ keywords, timeline, usage }` |
| `totalum.seo.domain.keywords({ country, language, domain, limit? })` | `{ domain, keywords, totalCount, usage }` |
| `totalum.seo.domain.competitors({ country, language, domain, limit? })` | `{ domain, competitors, usage }` |
| `totalum.seo.domain.keywordGap({ country, language, domain, competitor, limit?, mode?: 'shared' \| 'missing' })` | `{ domain, keywords, competitor, usage }` |
| `totalum.seo.domain.backlinks({ domain })` | `{ domain, rank, backlinks, referringDomains, referringDomainsNofollow, referringMainDomains, referringIps, brokenBacklinks, spamScore, firstSeen, topTlds, topCountries, usage }` |
| `totalum.seo.page.analyze({ url })` | `{ url, links, images, statusCode, title, description, score, content, canonical, headings, wordCount, hasStructuredData, issues, social, usage }` |
<!-- /totalum-sdk:signatures -->

- Every research call costs credits (`usage.credits` on each result; `ai.answer` and `ai.mentions` cost the most) and
  counts in the plan's SEO calls per minute (Free: 10): `RATE_LIMIT_EXCEEDED` (429, `Retry-After`; on a public page
  also per visitor). There is no monthly cap, so the app caps itself: never in a loop or on a page view, once per
  article or per owner action, results saved in the database. `NOT_AVAILABLE_IN_COUNTRY` (400): no data there for that language.
- An older project without these methods (`npm ls totalum-sdk` below 1.12.0): `npm install --save-exact
  totalum-sdk@1.12.0` before you write code that calls them (research while you build needs no update).

## Research before you build a site that must rank

Before you design the pages and write the copy, research once, in one Bash call, with `node scripts/seo.mjs` (it
prints each answer compact, with its credits). Keep it to about 6–8 calls:

```sh
node scripts/seo.mjs \
  keywords/ideas '{"keywords":["dentista barcelona","clinica dental barcelona"],"country":"es","language":"es","limit":30}' \
  serp/google '{"keyword":"dentista barcelona","country":"es","language":"es","city":"Barcelona"}' \
  ai/answer '{"prompt":"¿Cuál es la mejor clínica dental en Barcelona?","platform":"chatgpt","country":"es"}' \
  ai/answer '{"prompt":"¿Cuál es la mejor clínica dental en Barcelona?","platform":"perplexity","country":"es"}'
# then, on the 2–3 best organic results that are businesses like this one (not directories):
node scripts/seo.mjs page/analyze '{"url":"<organic url 1>"}' page/analyze '{"url":"<organic url 2>"}'
```

Routes: `serp/google`, `serp/google-ai-mode`, `serp/google-maps`, `ai/answer`, `ai/chatgpt-search`, `ai/mentions`,
`ai/keyword-volume`, `keywords/ideas`, `keywords/related`, `keywords/overview`, `keywords/trends`, `domain/keywords`,
`domain/competitors`, `domain/keyword-gap`, `domain/backlinks-summary`, `page/analyze` (the bodies are the methods'
inputs above). A blog or topic site: `keywords/related` on the topic instead of a city search.

Then build to the search intent and the gaps you found:

- **One main keyword per page** (volume, intent, difficulty) in its `metadata` `title` and `description`, H1 and URL;
  each public page in `src/app/sitemap.ts`.
- **Headings:** H2s for what the top pages and the AI Overview cover, plus what they miss.
- **FAQ:** the "People also ask" questions, answered on the page, with `FAQPage` JSON-LD.
- **Schema:** JSON-LD for the business type (`Dentist`, `LocalBusiness`, `Organization`, `Article`…) with only the
  facts the owner gave — never an invented address, phone, price or review. In a server component:
  `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />`.
- **For AI answers (GEO):** short, quotable answers first (who, where, what it costs, why), concrete facts, the names
  and sources the AIs cite; text depth comparable to the pages that rank.
- With the `designer`: give it the keyword, H1, H2s and FAQ questions of each page with the user's request.
- Put the target keywords in your project brief so a later prompt does not research again; say in your reply, in one
  sentence, which searches the pages target.

## Recipe — an app that writes SEO articles by itself

The app's server code calls `totalum.seo` for each article (3 calls), feeds the result to AI (`ai.md`) and stores
it. A cron job (`cron.md`) has 25 s per call, so each article is two steps: research → brief, then write → publish.
Table `articles`: `id`, `keyword`, `status` (`brief` | `published`), `brief`, `title`, `slug`, `description`,
`sections` and `faq` (JSON text), `createdAt`, `publishedAt`; the blog pages render `sections` as JSX (no raw HTML)
with `FAQPage`/`Article` JSON-LD.

```ts
// src/app/api/cron/daily-article/route.ts (registered once with totalum.cron.create, cron.md)
import { generateObject } from 'ai';
import { eq, gte } from 'drizzle-orm';
import { totalum } from 'totalum-sdk';
import { z } from 'zod';

import { model } from '@/agents/model';
import { db } from '@/db';
import { articles } from '@/db/schema';
import { cronJob } from '@/lib/cron-job';

const PLACE = { country: 'us', language: 'en' } as const;

export function POST(req: Request) {
  return cronJob(req, 'daily article', async () => {
    const [brief] = await db.select().from(articles).where(eq(articles.status, 'brief')).limit(1);
    if (!brief) {
      // the app's own cap: at most one article a day, however often the job runs
      const today = new Date().toISOString().slice(0, 10);
      const [done] = await db.select({ id: articles.id }).from(articles).where(gte(articles.createdAt, today)).limit(1);
      if (done) return { skipped: 'already one today' };
      // step 1: a keyword not used yet, what ranks for it and what the AIs answer
      const used = new Set((await db.select({ k: articles.keyword }).from(articles)).map((r) => r.k));
      const { keywords } = await totalum.seo.keywords.ideas({ keywords: ['personal finance'], ...PLACE, limit: 50 });
      const pick = keywords
        .filter((k) => !used.has(k.keyword) && k.intent === 'informational' && (k.difficulty ?? 100) <= 40)
        .sort((a, b) => (b.searchVolume ?? 0) - (a.searchVolume ?? 0))[0];
      if (!pick) return { skipped: 'no new keyword' };
      // together: a search can take 15 s, the step has 25
      const [serp, ai] = await Promise.all([
        totalum.seo.serp.google({ keyword: pick.keyword, ...PLACE }),
        totalum.seo.ai.answer({ prompt: pick.keyword, country: PLACE.country }),
      ]);
      await db.insert(articles).values({
        id: crypto.randomUUID(), keyword: pick.keyword, status: 'brief', createdAt: new Date().toISOString(),
        brief: JSON.stringify({
          questions: serp.peopleAlsoAsk.map((q) => q.question),
          topTitles: serp.organic.slice(0, 5).map((o) => o.title),
          aiOverview: serp.aiOverview?.text.slice(0, 1500) ?? null,
          aiAnswer: ai.answer.slice(0, 1500),
          related: serp.relatedSearches.slice(0, 8),
        }),
      });
      const jobId = req.headers.get('Totalum-Cron-Job-Id');
      if (jobId) await totalum.cron.trigger(jobId); // step 2 now
      return { researched: pick.keyword };
    }
    // step 2: write from the brief, publish, tell the search engines
    const { object } = await generateObject({
      model: model('fast'),
      schema: z.object({
        title: z.string(), slug: z.string(), description: z.string(),
        sections: z.array(z.object({ heading: z.string(), paragraphs: z.array(z.string()) })),
        faq: z.array(z.object({ q: z.string(), a: z.string() })),
      }),
      prompt: `Write an original, accurate article for "${brief.keyword}" (sections, answer-first, 1,200 words, ` +
        `cover these questions and what the top results and AI answers say, add what they miss): ${brief.brief}`,
    });
    const { sections, faq, ...meta } = object;
    await db.update(articles)
      .set({ ...meta, sections: JSON.stringify(sections), faq: JSON.stringify(faq), status: 'published',
        publishedAt: new Date().toISOString() })
      .where(eq(articles.id, brief.id));
    // custom domains only; Totalum's own hosts are skipped. Errors here must not fail the job.
    await totalum.seo.notifyChanged([`${process.env.NEXT_PUBLIC_APP_URL}/blog/${object.slug}`]).catch(() => undefined);
    return { published: object.slug };
  });
}
```

- **Each run spends the owner's credits** (3 SEO calls + the AI writing): demo articles are seed rows you write
  (`seed.md`), never made by running the pipeline; test it once, one `curl -X POST localhost:3100/api/cron/<name>`
  per step, never in a loop or per topic.
- A refusal (`RATE_LIMIT_EXCEEDED`, `INSUFFICIENT_CREDITS`, `FEATURE_LIMIT_REACHED`) is thrown, never
  retried in a loop: the run fails, three failures in a row pause the job and the owner is told
  (`isTotalumError(err)` to show it on an admin page).
- Keyword strategy, content briefs or a content plan inside an app: the same calls (`keywords.ideas`/`related` for
  topics, `serp.google` + `page.analyze` for competitors, `ai.answer` for GEO angles), saved in the database.
