// site/ source files: the shared Privacy and Legal pages, the redirect that gives Privacy one
// home, and the sitemap (no network, no build needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'site');
const read = f => readFileSync(join(site, f), 'utf8');

test('/assets/privacy.html is redirected to /privacy.html with a 301', () => {
  assert.match(read('_redirects'), /^\/assets\/privacy\.html\s+\/privacy\.html\s+301\s*$/m);
});

test('the sitemap lists Privacy and Legal at the root, not the old Privacy URL', () => {
  const xml = read('sitemap.xml');
  assert.match(xml, /<loc>https:\/\/makerlens\.kokoroou\.com\/privacy\.html<\/loc>/);
  assert.match(xml, /<loc>https:\/\/makerlens\.kokoroou\.com\/legal\.html<\/loc>/);
  assert.doesNotMatch(xml, /assets\/privacy\.html/);
});

test('Privacy keeps the anchors the tools link to, Legal links both repositories', () => {
  const priv = read('privacy.html');
  for (const id of ['files', 'analytics', 'feedback', 'hosting']) assert.ok(priv.includes(`id="${id}"`), `#${id}`);
  const legal = read('legal.html');
  assert.ok(legal.includes('github.com/Kokoroou/rpgmaker-assets-viewer/blob/main/LEGAL.md'));
  assert.ok(legal.includes('github.com/Kokoroou/rpgmaker-events-viewer'));
});

const GUIDES = ['/guides/assets/rpgmvp/', '/guides/assets/rgss3a/', '/guides/assets/2000-2003/', '/guides/events/dialogue/', '/guides/events/endings/'];

test('guides: /guides/<tool>/<topic>/, in the sitemap, llms.txt and on /guides/, linked from the home page', () => {
  const xml = read('sitemap.xml'), llms = read('llms.txt'), hub = read('guides/index.html'), home = read('index.html');
  assert.ok(xml.includes('<loc>https://makerlens.kokoroou.com/guides/</loc>'));
  assert.ok(home.includes('href="/guides/"'));
  for (const g of GUIDES) {
    assert.match(g, /^\/guides\/(assets|events)\/[a-z0-9]+(-[a-z0-9]+)?\/$/, g);
    assert.ok(existsSync(join(site, g, 'index.html')), g);
    assert.ok(xml.includes(`<loc>https://makerlens.kokoroou.com${g}</loc>`), `sitemap: ${g}`);
    assert.ok(llms.includes(`https://makerlens.kokoroou.com${g}`), `llms.txt: ${g}`);
    assert.ok(hub.includes(`href="${g}"`), `/guides/: ${g}`);
    assert.ok(home.includes(`href="${g}"`), `home: ${g}`);
  }
  for (const t of ['assets', 'events']) assert.match(read('_redirects'), new RegExp(`^/guides/${t}/ /guides/ 301$`, 'm'));
});

test('guides never say a key is worked out from the files, and lead with viewing', () => {
  for (const g of GUIDES) {
    const html = read(g.slice(1) + 'index.html');
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    assert.doesNotMatch(title, /extract/i, `${g}: title`);
    assert.doesNotMatch(html, /\b(recover|guess|brute|crack)\w*\b[^.]{0,40}\bkey/i, `${g}: key wording`);
    assert.doesNotMatch(html, /fixed key|universal key|master key|without (?:a|the) key|deadcafe|checked against/i, `${g}: key wording`);
  }
});

test('page titles follow the family format', () => {
  for (const f of ['index.html', 'privacy.html', 'legal.html', 'terms.html', 'copyright.html', '404.html',
    'privacy/vi/index.html', 'legal/vi/index.html', 'terms/vi/index.html', 'copyright/vi/index.html',
    'support.html', 'support/vi/index.html', 'guides/index.html', ...GUIDES.map(g => g.slice(1) + 'index.html')]) {
    const t = read(f).match(/<title>([^<]*)<\/title>/)[1];
    assert.match(t, / \| MakerLens$/, f);
    const shown = t.replace(/&amp;/g, '&');
    assert.ok(shown.length <= 65, `${f}: ${shown.length} characters`);
  }
  assert.ok(existsSync(join(site, 'js', 'theme-init.js')));
});

const LEGAL_PAGES = ['privacy.html', 'terms.html', 'copyright.html', 'legal.html'];
// Pages with a Vietnamese twin: the legal pages plus Support.
const PAIRED = [...LEGAL_PAGES, 'support.html'];

const viOf = f => f.replace(/\.html$/, '/vi/');

test('every legal page has a Vietnamese twin at <page>/vi/ (suffix, no /vi/ prefix), both listed in the sitemap', () => {
  const xml = read('sitemap.xml');
  assert.ok(!existsSync(join(site, 'vi')), 'no /vi/ prefix folder');
  for (const f of PAIRED) {
    assert.ok(existsSync(join(site, viOf(f), 'index.html')), viOf(f));
    for (const p of [f, viOf(f)]) assert.ok(xml.includes(`<loc>https://makerlens.kokoroou.com/${p}</loc>`), p);
  }
});

test('the language links sit in the footer, one per language, the current one marked', () => {
  for (const f of PAIRED) {
    for (const [page, cur] of [[f, '/' + f], [viOf(f) + 'index.html', '/' + viOf(f)]]) {
      const html = read(page);
      assert.ok(!html.includes('lang-alt'), `${page}: no language banner at the top`);
      const line = html.split('<footer')[1].match(/<p class="foot-lang">.*?<\/p>/)[0];
      for (const u of ['/' + f, '/' + viOf(f)]) assert.ok(line.includes(`href="${u}"`), `${page} → ${u}`);
      assert.ok(line.includes(`href="${cur}" aria-current="page"`), `${page}: current language marked`);
    }
  }
});

test('every page footer links Privacy, Terms and Copyright', () => {
  for (const f of ['index.html', '404.html', ...LEGAL_PAGES]) {
    const foot = read(f).split('<footer')[1];
    for (const p of ['/privacy.html', '/terms.html', '/copyright.html']) assert.ok(foot.includes(`href="${p}"`), `${f} → ${p}`);
  }
  for (const f of LEGAL_PAGES) {
    const foot = read(viOf(f) + 'index.html').split('<footer')[1];
    for (const p of ['/privacy/vi/', '/terms/vi/', '/copyright/vi/']) assert.ok(foot.includes(`href="${p}"`), `${viOf(f)} → ${p}`);
  }
});

test('the contact address is receive-only and points to GitHub Issues for replies', () => {
  for (const f of ['privacy.html', 'terms.html', 'copyright.html', 'privacy/vi/index.html', 'terms/vi/index.html', 'copyright/vi/index.html']) {
    const html = read(f);
    assert.ok(html.includes('mailto:contact+makerlens@kokoroou.com'), f);
    assert.ok(html.includes('https://github.com/Kokoroou/makerlens/issues'), f);
  }
});

test('Support: one page per language, linked from every footer; the tip platform is named only there', () => {
  const pages = readdirSync(site, { recursive: true }).filter(f => f.endsWith('.html') && !f.startsWith('naver'));
  for (const f of pages) {
    const html = read(f);
    const isSupport = f === 'support.html' || f === join('support', 'vi', 'index.html');
    if (!isSupport) assert.ok(!html.includes('ko-fi.com'), `${f}: link /support.html, not the tip platform (it may change)`);
    if (!html.includes('<footer')) continue;
    const foot = html.split('<footer')[1];
    const vi = /<html lang="vi">/.test(html);
    assert.ok(foot.includes(vi ? 'href="/support/vi/"' : 'href="/support.html"'), `${f}: footer links Support`);
  }
  for (const f of ['support.html', 'support/vi/index.html']) {
    const html = read(f);
    assert.ok(html.includes('href="https://ko-fi.com/makerlens"'), `${f}: Ko-fi`);
    assert.ok(html.includes('src="/img/support-qr-vn.png"'), `${f}: Vietnamese QR code`);
  }
});
