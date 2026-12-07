/**
 * Pages a search engine or an AI crawler can read without running the app.
 *
 * The app is one script: its HTML is an empty `#root`, and crawlers that do
 * not run JavaScript (most AI ones) see nothing. So the build also writes:
 *
 * * `/guide/` and `/ru/guide/` — the user guide (`docs/guide*.md`) as plain
 *   HTML, with its screenshots;
 * * `/guides/endministrator/` and `/ru/guides/endministrator/` — the
 *   Endministrator guide (`docs/guides/endministrator*.md`), with its clips
 *   (`docs/guides/endministrator/*.webm`) and footnotes;
 * * `/agents/` and `/ru/agents/` — how to use the calculator from an AI
 *   assistant (`docs/agents*.md`);
 * * `<page>/index.md` — the same text of each page as Markdown (`llms.txt` points to it);
 * * `/agents/andresbench-skill.zip` and `/agents/andresbench-skill-claude.zip` —
 *   the Agent Skill (`skills/andresbench/SKILL.md`) with its reference files
 *   written from the bundle this build ships (`mcp/src/skill.ts`), so the
 *   download follows every data update;
 * * `/sitemap.xml`.
 *
 * The guides stay written once, in `docs/`; GitHub shows the same files.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import { Marked, type Tokens } from 'marked';
import markedFootnote from 'marked-footnote';
import type { Plugin } from 'vite';

import { dataFrom } from '../mcp/src/data';
import { skillArchives } from '../mcp/src/skill';
import { ENDPOINT, SCRIPT } from './src/analytics';
import { en } from './src/i18n/en';
import { ru } from './src/i18n/ru';

const SITE = 'https://andresbench.moe';
const REPO = 'https://github.com/andresbench/calculator';
const DOCS = fileURLToPath(new URL('../docs/', import.meta.url));
const SKILL_MD = fileURLToPath(new URL('../skills/andresbench/SKILL.md', import.meta.url));
const BUNDLE = fileURLToPath(new URL('./public/data/bundle.json', import.meta.url));
const BUNDLE_RU = fileURLToPath(new URL('./public/data/bundle.ru.json', import.meta.url));

interface Guide {
  /** The same text in two languages shares an id: they are each other's translation. */
  id: 'app' | 'endministrator' | 'agents';
  lang: 'en' | 'ru';
  source: string;
  path: string;
  title: string;
  description: string;
  /** The footnote list's heading and the label of its links back to the text ({0} is the number). */
  footnotes: { title: string; back: string };
}

const GUIDES: Guide[] = [
  {
    id: 'app',
    lang: 'en',
    source: 'guide.md',
    path: '/guide/',
    title: 'How to use Andre’s Bench — Arknights: Endfield damage calculator',
    description:
      'Guide to Andre’s Bench, a free damage calculator and rotation track for Arknights: Endfield: builds, Enka import, the rotation track, the .rot notation and what the numbers account for.',
    footnotes: { title: 'Footnotes', back: 'Back to the text, reference {0}' },
  },
  {
    id: 'app',
    lang: 'ru',
    source: 'guide.ru.md',
    path: '/ru/guide/',
    title: 'Как пользоваться Andre’s Bench — калькулятор урона Arknights: Endfield',
    description:
      'Руководство по Andre’s Bench — бесплатному калькулятору урона и треку ротаций для Arknights: Endfield: билды, импорт из Enka, трек ротаций, нотация .rot и что учитывают числа.',
    footnotes: { title: 'Сноски', back: 'Назад к тексту, ссылка {0}' },
  },
  {
    id: 'endministrator',
    lang: 'en',
    source: 'guides/endministrator.md',
    path: '/guides/endministrator/',
    title: 'Endministrator guide: weapon, gear and teams — Arknights: Endfield',
    description:
      'A text guide to the Endministrator in Arknights: Endfield: the seal, the rotation, weapon, gear and stats, upgrade order and teams. Numbers come from the Andre’s Bench calculator and from measurements in the game; game version 1.7.',
    footnotes: { title: 'Footnotes', back: 'Back to the text, reference {0}' },
  },
  {
    id: 'endministrator',
    lang: 'ru',
    source: 'guides/endministrator.ru.md',
    path: '/ru/guides/endministrator/',
    title: 'Гайд по Эндминистратору: оружие, гир и команды — Arknights: Endfield',
    description:
      'Текстовый гайд по Эндминистратору в Arknights: Endfield: печать, ротация, оружие, гир и статы, порядок прокачки и команды. Числа взяты из калькулятора Andre’s Bench и из замеров в игре; версия игры 1.7.',
    footnotes: { title: 'Сноски', back: 'Назад к тексту, ссылка {0}' },
  },
  {
    id: 'agents',
    lang: 'en',
    source: 'agents.md',
    path: '/agents/',
    title: 'Use Andre’s Bench from your AI assistant — Arknights: Endfield rotations',
    description:
      'How to write, check and share Arknights: Endfield rotations through ChatGPT, Claude, Cursor or another AI assistant: connect the Andre’s Bench MCP server, install its skill in Gemini or Claude, or paste a prompt, and get a link that opens the rotation on the track.',
    footnotes: { title: 'Footnotes', back: 'Back to the text, reference {0}' },
  },
  {
    id: 'agents',
    lang: 'ru',
    source: 'agents.ru.md',
    path: '/ru/agents/',
    title: 'Andre’s Bench из вашего ИИ-ассистента — ротации Arknights: Endfield',
    description:
      'Как записывать, проверять и показывать ротации Arknights: Endfield через ChatGPT, Claude, Cursor или другого ИИ-ассистента: подключите MCP-сервер Andre’s Bench, установите его скил в Gemini или Claude или вставьте промпт и получите ссылку, которая открывает ротацию на треке.',
    footnotes: { title: 'Сноски', back: 'Назад к тексту, ссылка {0}' },
  },
];

/** The guide in every language, itself included. */
function versions(guide: Guide): Guide[] {
  return GUIDES.filter((item) => item.id === guide.id);
}

/** A link in the guide, as it should read on the site. */
function rewrite(href: string): string {
  if (/^([a-z]+:|#)/i.test(href)) return href;
  // A path on the site itself, like the operator icons the calculator shows (/img/...).
  if (href.startsWith('/')) return href;
  if (href.startsWith('img/')) return `/guide/${href}`;
  // Clips and screenshots sit in docs/guides/<name>/ and are served from /guides/<name>/, for both languages.
  if (/\.(webm|webp)$/i.test(href)) return `/guides/${href}`;
  // A page of the site, with or without a heading (`guide.md#what-to-trust`).
  const [file = '', heading] = href.split('#');
  const own = GUIDES.find((guide) => guide.source === file);
  if (own) return heading ? `${own.path}#${heading}` : own.path;
  // Anything else in docs/ lives on GitHub.
  return new URL(href, `${REPO}/blob/main/docs/`).href;
}

function isVideo(href: string): boolean {
  return /\.webm$/i.test(href);
}

/** A screenshot in a gallery: cut to this size by publish/import_guide.py, so the page can reserve its place. */
const SHOT = { width: 591, height: 1163 };

function isShot(href: string): boolean {
  return /^\/guides\/[^/]+\/shots\/[^/]+\.webp$/.test(href);
}

/** The cheat-sheet card at the top of a guide: scaled to this size by publish/import_guide.py. */
const CARD = { width: 1600, height: 1280 };

function isCard(href: string): boolean {
  return /^\/guides\/[^/]+\/card-[a-z]+\.webp$/.test(href);
}

/** An operator or weapon icon: the calculator's own file, small and in line with the text. */
function isIcon(href: string): boolean {
  return /^\/img\/(operators|weapons)\//.test(href);
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

function render(markdown: string, guide: Guide): string {
  const marked = new Marked({
    gfm: true,
    walkTokens(token) {
      if (token.type === 'link' || token.type === 'image') {
        const link = token as Tokens.Link | Tokens.Image;
        link.href = rewrite(link.href);
      }
    },
    renderer: {
      heading({ tokens, depth, text }) {
        const inner = this.parser.parseInline(tokens);
        return `<h${depth} id="${slug(text)}">${inner}</h${depth}>\n`;
      },
      image({ href, title, text }) {
        if (isVideo(href)) {
          // A clip is a silent loop that plays like a GIF, and says in words what to watch. It loads
          // nothing until CLIPS_SCRIPT finds it near the screen; without the script `controls` stays.
          return (
            `<figure class="clip"><video src="${href}" controls loop muted playsinline preload="none" width="1280" height="720" ` +
            `aria-label="${escape(text)}"></video><figcaption>${escape(text)}</figcaption></figure>\n`
          );
        }
        if (isIcon(href)) return `<img class="icon" src="${href}" alt="${escape(text)}" width="28" height="28" loading="lazy">`;
        const caption = title ? ` title="${escape(title)}"` : '';
        return `<img src="${href}" alt="${escape(text)}"${caption} loading="lazy">`;
      },
      paragraph({ tokens }) {
        const parts = tokens.filter((token) => !(token.type === 'text' && token.raw.trim() === ''));
        // A clip on a line of its own is a block, not text: no <p> around the <figure>.
        const only = parts.length === 1 ? parts[0] : undefined;
        if (only?.type === 'image' && isVideo((only as Tokens.Image).href)) return this.parser.parseInline(tokens);
        // The card: a link to the whole file. It is the first screen, so it is not lazy.
        const card = parts.length === 1 ? (parts[0] as Tokens.Link) : undefined;
        if (card?.type === 'link' && isCard(card.href)) {
          const image = card.tokens.find((inner) => inner.type === 'image') as Tokens.Image;
          return (
            `<figure class="card"><a href="${card.href}"><img src="${image.href}" alt="${escape(image.text)}" ` +
            `width="${CARD.width}" height="${CARD.height}"></a></figure>\n`
          );
        }
        // Screenshots, each a link to the whole file: a gallery, with the alt as the caption.
        if (parts.length > 0 && parts.every((token) => token.type === 'link' && isShot((token as Tokens.Link).href))) {
          const figures = parts.map((token) => {
            const link = token as Tokens.Link;
            const image = link.tokens.find((inner) => inner.type === 'image') as Tokens.Image;
            const caption = escape(image.text);
            return (
              `<figure><a href="${link.href}"><img class="shot" src="${image.href}" alt="${caption}" ` +
              `width="${SHOT.width}" height="${SHOT.height}" loading="lazy"></a><figcaption>${caption}</figcaption></figure>`
            );
          });
          return `<div class="gallery">${figures.join('')}</div>\n`;
        }
        // A line of icons alone (under a team's heading) is a row.
        if (parts.length > 0 && parts.every((token) => token.type === 'image' && isIcon((token as Tokens.Image).href))) {
          return `<p class="icons">${this.parser.parseInline(tokens)}</p>\n`;
        }
        return false;
      },
    },
  }).use(
    // Footnotes: numbered in the order they are first met, listed at the end of the page with links both ways.
    markedFootnote({ description: guide.footnotes.title, headingClass: '', backRefLabel: guide.footnotes.back }),
  );
  return marked.parse(markdown, { async: false });
}

/** The Markdown copy, with links that work from anywhere: it is read on its own. */
function absolute(markdown: string): string {
  return markdown.replace(/\]\(([^)\s]+)\)/g, (_, href: string) => {
    const link = rewrite(href);
    return `](${link.startsWith('/') ? SITE + link : link})`;
  });
}

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The calculator's logo, inline, as Chrome.tsx does: without its own <style>, which would paint the page. */
const LOGO = readFileSync(new URL('./assets/logo.svg', import.meta.url), 'utf8').replace(/<style>[\s\S]*?<\/style>/, '');

/**
 * The app's header (Chrome.tsx) as static HTML: the same classes and styles, the
 * same strings from the i18n catalogues. The buttons lead into the app, the
 * language switch to the same page in the other language.
 */
function header(guide: Guide): string {
  const t = guide.lang === 'ru' ? ru : en;
  const guides = GUIDES.find((item) => item.id === 'endministrator' && item.lang === guide.lang)!;
  const here = guide.id === 'endministrator';
  const agents = GUIDES.find((item) => item.id === 'agents' && item.lang === guide.lang)!;
  const onAgents = guide.id === 'agents';
  const sections = [
    `<a class="chip${here ? ' chip--on' : ''}" href="${guides.path}"${here ? ' aria-current="page"' : ''}>${t.site.nav.guides}</a>`,
    `<a class="chip${onAgents ? ' chip--on' : ''}" href="${agents.path}"${onAgents ? ' aria-current="page"' : ''}>${t.site.nav.agents}</a>`,
    `<a class="chip" href="/">${t.site.nav.roster}</a>`,
    `<a class="chip" href="/#track">${t.site.nav.track}</a>`,
    `<a class="chip" href="/#about">${t.site.nav.about}</a>`,
  ];
  const languages = versions(guide).map((item) => {
    const on = item === guide;
    return `<a class="chip${on ? ' chip--on' : ''}" href="${item.path}" hreflang="${item.lang}" lang="${item.lang}" title="${escape(t.language[item.lang])}"${on ? ' aria-current="true"' : ''}>${item.lang.toUpperCase()}</a>`;
  });
  return `<div class="shell">
      <header class="site">
        <a class="site__brand" href="/"><span class="site__logo" aria-hidden="true">${LOGO}</span><span class="site__name">Andre&rsquo;s Bench</span><span class="site__alpha" title="${escape(t.site.alphaTitle)}">${t.site.alpha}</span><span class="site__tag">${t.site.tag}</span></a>
        <nav class="site__nav" aria-label="${escape(t.site.navLabel)}">
          ${sections.join('\n          ')}
          <span class="lang" role="group" aria-label="${escape(t.language.label)}">${languages.join('')}</span>
        </nav>
      </header>
    </div>`;
}

/**
 * GoatCounter's snippet for a page: the same server and the same rules as
 * src/analytics.ts (no cookies, the address never goes). The path is fixed per
 * page, without the trailing slash, so no URL of a visitor's can become a path;
 * the title is the page's own (count.js takes it from the document), and the
 * referrer is the browser's, which is the point: it shows where readers come from.
 */
function counter(guide: Guide): string {
  const settings = escape(JSON.stringify({ path: guide.path.replace(/\/$/, '') }));
  return `<script async src="${SCRIPT}" data-goatcounter="${ENDPOINT}" data-goatcounter-settings="${settings}"></script>`;
}

function page(guide: Guide, body: string, counted: boolean): string {
  const english = versions(guide).find((item) => item.lang === 'en')!;
  const alternates = versions(guide)
    .map((item) => `<link rel="alternate" hreflang="${item.lang}" href="${SITE}${item.path}">`)
    .join('\n    ');
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: guide.title,
    description: guide.description,
    inLanguage: guide.lang,
    url: `${SITE}${guide.path}`,
    isPartOf: { '@type': 'WebSite', name: 'Andre’s Bench', url: `${SITE}/` },
    about: { '@type': 'VideoGame', name: 'Arknights: Endfield' },
  };
  return `<!doctype html>
<html lang="${guide.lang}">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escape(guide.title)}</title>
    <meta name="description" content="${escape(guide.description)}">
    <link rel="canonical" href="${SITE}${guide.path}">
    ${alternates}
    <link rel="alternate" hreflang="x-default" href="${SITE}${english.path}">
    <link rel="alternate" type="text/markdown" href="${SITE}${guide.path}index.md">
    <link rel="icon" type="image/svg+xml" href="/favicon.svg">
    <meta name="theme-color" content="#14161a">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="Andre’s Bench">
    <meta property="og:title" content="${escape(guide.title)}">
    <meta property="og:description" content="${escape(guide.description)}">
    <meta property="og:url" content="${SITE}${guide.path}">
    <meta property="og:image" content="${SITE}/og.png">
    <meta property="og:locale" content="${guide.lang === 'ru' ? 'ru_RU' : 'en_US'}">
    <meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">${JSON.stringify(ld)}</script>
    <style>${STYLE}</style>
  </head>
  <body>
    ${header(guide)}
    <main>
${body}
    </main>
    <script>${HEADER_SCRIPT}</script>${body.includes('<video') ? `\n    <script>${CLIPS_SCRIPT}</script>` : ''}${counted ? `\n    ${counter(guide)}` : ''}
    <footer>
      <a href="/">andresbench.moe</a> · <a href="${REPO}">GitHub</a> · <a href="https://ko-fi.com/andresbench">Ko-fi</a>
    </footer>
  </body>
</html>
`;
}

/**
 * What the app does when the language is picked, for a link in the header: the
 * page's language is remembered (the key of src/i18n/index.ts), so the app opens
 * in the language of the page it was reached from.
 */
const HEADER_SCRIPT = `
(function () {
  document.querySelector('header.site').addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a');
    if (!link) return;
    try { localStorage.setItem('andresbench.lang', link.getAttribute('hreflang') || document.documentElement.lang); } catch (error) { /* blocked storage: the app asks the browser */ }
  });
})();
`;

/**
 * Plays a clip only while it is within 200 px of the screen, so opening a page
 * downloads none of them and scrolling to one loads just that one. Clips start
 * with `controls` (the fallback without this script, or when the browser refuses
 * to autoplay); the script takes them off and puts them back if play() is refused.
 */
const CLIPS_SCRIPT = `
(function () {
  var clips = document.querySelectorAll('figure.clip video');
  if (!clips.length || !('IntersectionObserver' in window)) return;
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var video = entry.target;
      if (!entry.isIntersecting) { video.pause(); return; }
      var started = video.play();
      if (started) started.catch(function () { video.controls = true; });
    });
  }, { rootMargin: '200px 0px' });
  clips.forEach(function (video) { video.controls = false; observer.observe(video); });
})();
`;

/** The app's palette (styles.css): the site is always dark. */
const STYLE = `
:root { --bg: #14161a; --panel: #1c1f26; --line: #2a2f39; --text: #e6e6e6; --dim: #9099a8; --accent: #7aa2f7; --gold: #e0b75a; color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main, footer { max-width: 820px; margin: 0 auto; padding: 0 16px; }
a { color: var(--accent); }
/* The header is the app's (styles.css): same rules, so the two look alike. */
.shell { max-width: 1180px; margin: 0 auto; padding: 24px 16px 0; font: 14px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.site { display: flex; align-items: center; justify-content: space-between; gap: 12px 24px; flex-wrap: wrap; padding-bottom: 14px; margin-bottom: 18px; border-bottom: 1px solid var(--line); }
.site__brand { display: flex; align-items: center; gap: 10px; color: var(--text); text-decoration: none; min-width: 0; }
.site__logo { display: block; width: 40px; height: 40px; flex: none; }
.site__logo svg { display: block; width: 100%; height: 100%; }
.site__logo svg .line { fill: #ece9e1; }
.site__logo svg .gold { fill: #e0b75a; }
.site__name { font-size: 22px; font-weight: 650; letter-spacing: -0.01em; white-space: nowrap; }
.site__tag { color: var(--dim); font-size: 14px; }
.site__alpha { font-size: 11px; font-weight: 650; letter-spacing: 0.06em; text-transform: uppercase; padding: 2px 7px; border-radius: 999px; border: 1px solid #e0b75a; color: #e0b75a; white-space: nowrap; }
.site__nav { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.site__nav .lang { margin-left: 8px; }
.lang { display: inline-flex; gap: 4px; }
.chip { background: var(--panel); border: 1px solid var(--line); color: var(--dim); border-radius: 999px; padding: 5px 12px; cursor: pointer; font: inherit; display: inline-block; text-decoration: none; }
.chip:hover { color: var(--text); }
.chip--on { color: #14161a; background: var(--accent); border-color: transparent; font-weight: 600; }
@media (max-width: 560px) { .site__tag { display: none; } }
main { padding-top: 8px; padding-bottom: 32px; }
h1 { font-size: 30px; line-height: 1.25; margin: 24px 0 12px; }
h2 { font-size: 22px; margin: 36px 0 10px; padding-top: 8px; border-top: 1px solid var(--line); }
h3 { font-size: 18px; margin: 26px 0 8px; }
img { display: block; max-width: 100%; height: auto; margin: 16px 0; border: 1px solid var(--line); border-radius: 8px; }
code { font: 0.9em ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--panel); padding: 1px 5px; border-radius: 4px; }
pre { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; overflow-x: auto; }
pre code { padding: 0; background: none; }
blockquote { margin: 16px 0; padding: 8px 16px; border-left: 3px solid var(--gold); background: var(--panel); border-radius: 0 8px 8px 0; }
table { border-collapse: collapse; display: block; overflow-x: auto; margin: 16px 0; }
th, td { border: 1px solid var(--line); padding: 6px 10px; text-align: left; vertical-align: top; }
footer { padding-top: 16px; padding-bottom: 32px; border-top: 1px solid var(--line); color: var(--dim); font-size: 14px; }
figure.clip { margin: 16px 0; }
figure.clip video { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
thead:not(:has(th:not(:empty))) { display: none; }
img.icon { display: inline-block; width: 28px; height: 28px; margin: -4px 6px -4px 0; vertical-align: middle; border: 0; border-radius: 6px; background: var(--panel); }
td:has(> img.icon + strong):not(:has(img.icon + img.icon)) { white-space: nowrap; }
p.icons { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 14px; }
p.icons img.icon { width: 32px; height: 32px; margin: 0; }
figure.card { margin: 16px 0; }
figure.card img { display: block; width: 100%; height: auto; margin: 0; }
nav.toc { margin: 0 0 8px; font-size: 15px; line-height: 1.45; }
nav.toc ul { margin: 0; padding-left: 18px; }
nav.toc > ul { padding-left: 0; list-style: none; column-count: 2; column-gap: 32px; }
nav.toc > ul > li { break-inside: avoid; margin: 0 0 8px; }
nav.toc a { text-decoration: none; }
nav.toc a:hover { text-decoration: underline; }
nav.toc > ul > li > a { font-weight: 600; }
nav.toc ul ul { margin-top: 2px; font-size: 14px; }
nav.toc li li { margin: 1px 0; }
@media (max-width: 560px) { nav.toc > ul { column-count: 1; } }
.gallery { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0; }
.gallery figure { margin: 0; }
.gallery img.shot { display: block; width: 100%; height: auto; margin: 0; }
.gallery figcaption { margin-top: 6px; font-size: 13px; line-height: 1.35; }
@media (max-width: 560px) { .gallery { grid-template-columns: repeat(2, 1fr); } }
/* On a phone an icon in a narrow cell wraps the row: a team's four icons and a weapon's name lose theirs, the names stay. */
@media (max-width: 560px) { td:has(img.icon + img.icon) img.icon, td:has(img.icon + code) img.icon { display: none; } }
figcaption { margin-top: 6px; color: var(--dim); font-size: 14px; }
sup { line-height: 0; }
[data-footnote-ref] { padding: 0 1px; text-decoration: none; }
.footnotes { font-size: 14px; color: var(--dim); }
.footnotes ol { padding-left: 28px; }
.footnotes li { margin: 4px 0; }
.footnotes li p { margin: 0; }
.footnotes li:target, [data-footnote-ref]:target { background: var(--panel); outline: 1px solid var(--gold); border-radius: 4px; }
[data-footnote-backref] { margin-left: 4px; text-decoration: none; }
`;

function sitemap(): string {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${SITE}/`, priority: '1.0', alternates: '' },
    ...GUIDES.map((guide) => ({
      loc: `${SITE}${guide.path}`,
      priority: '0.8',
      // Every language version lists all of them, itself included.
      alternates: versions(guide)
        .map((item) => `\n    <xhtml:link rel="alternate" hreflang="${item.lang}" href="${SITE}${item.path}"/>`)
        .join(''),
    })),
  ];
  const entries = urls.map(({ loc, priority, alternates }) => {
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>${alternates}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;
}

/** Writes the guide pages, their Markdown and the sitemap into the build. */
export function staticPages(): Plugin {
  let counted = false;
  return {
    name: 'andresbench-static-pages',
    apply: 'build',
    // Visits are counted in the production build only, as in the app.
    configResolved(config) {
      counted = config.isProduction;
    },
    generateBundle() {
      for (const guide of GUIDES) {
        const markdown = readFileSync(`${DOCS}${guide.source}`, 'utf8');
        const dir = guide.path.slice(1);
        this.emitFile({ type: 'asset', fileName: `${dir}index.html`, source: page(guide, render(markdown, guide), counted) });
        this.emitFile({ type: 'asset', fileName: `${dir}index.md`, source: absolute(markdown) });
      }
      for (const name of readdirSync(`${DOCS}img`)) {
        this.emitFile({ type: 'asset', fileName: `guide/img/${name}`, source: readFileSync(`${DOCS}img/${name}`) });
      }
      // The clips and screenshots of the guides, docs/guides/<name>/... to /guides/<name>/... beside the pages.
      for (const name of readdirSync(`${DOCS}guides`, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(webm|webp)$/i.test(file))) {
        this.emitFile({ type: 'asset', fileName: `guides/${name}`, source: readFileSync(`${DOCS}guides/${name}`) });
      }
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() });
      // The skill's archives, from the bundle this build ships: the reference never lags a data update.
      if (existsSync(BUNDLE)) {
        const data = dataFrom({
          bundle: readFileSync(BUNDLE, 'utf8'),
          ru: existsSync(BUNDLE_RU) ? readFileSync(BUNDLE_RU, 'utf8') : null,
          source: BUNDLE,
        });
        const { flat, folder } = skillArchives(data, readFileSync(SKILL_MD, 'utf8'));
        this.emitFile({ type: 'asset', fileName: 'agents/andresbench-skill.zip', source: flat });
        this.emitFile({ type: 'asset', fileName: 'agents/andresbench-skill-claude.zip', source: folder });
      } else {
        this.warn(`no ${BUNDLE}: the skill archives are not built (python3 tools/ef/export.py)`);
      }
    },
  };
}
