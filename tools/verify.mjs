import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const { messages, detectLanguage } = createRequire(import.meta.url)('../locales.js');
const calc = createRequire(import.meta.url)('../calc.js');
const read = file => readFileSync(file,'utf8').replaceAll('\r\n','\n');

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('(A)-class SA-only ar + en languages, R127 dialog language placement, and primary language fallback', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['ar', 'en']);
  const page = read('index.html');
  assert.match(page, /<html\b[^>]*\bdata-region="SA"/);
  assert.doesNotMatch(page.match(/<header\b[\s\S]*?<\/header>/)?.[0] || '', /id="language"/);
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="language"[\s\S]*?<\/dialog>/);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of page.matchAll(/data-text="([^"]+)"/g)) assert.ok(t[field], lang + ' ' + field);
  }
  assert.equal(detectLanguage(['ar-SA', 'en-US']), 'ar');
  assert.equal(detectLanguage(['en-GB', 'ar']), 'en');
  assert.equal(detectLanguage(['pl-PL', 'ar']), 'en');
  assert.equal(detectLanguage(['zh-TW', 'ar']), 'en');
  assert.equal(detectLanguage([], 'ar'), 'ar');
});

test('LAW_META, UTC date helpers, zero-drift integer halala math, and CSV guard', () => {
  assert.equal(calc.LAW_META.region, 'SA');
  assert.equal(calc.LAW_META.taxYear, '2025-2026');
  assert.ok(calc.LAW_META.authority.includes('ZATCA'));
  assert.match(calc.LAW_META.officialUrl, /^https:\/\//);

  assert.equal(calc.isLawReviewDue(Date.UTC(2026, 11, 28)), false);
  assert.equal(calc.isLawReviewDue(Date.UTC(2027, 0, 1)), true);

  assert.equal(calc.diffDaysUtc('2025-01-01', '2025-12-31'), 365);
  assert.equal(calc.diffDaysUtc('2024-01-01', '2024-12-31'), 366);
  assert.equal(calc.whtDeadlineUtc('2026-03-15'), '2026-04-10');
  assert.equal(calc.whtDeadlineUtc('2026-12-31'), '2027-01-10');

  // 60% Saudi/GCC Zakat + 40% Foreign CIT on 2,500,000 SAR base & 1,200,000 SAR profit (Hijri 354d)
  const mix = calc.calculateZakatCit({
    saudiPct: 60,
    netProfitSar: '1200000',
    zakatBaseSar: '2500000',
    calendarMode: 'hijri',
    rhqExempt: false
  });
  assert.equal(mix.saudiZakatBaseHalalas + mix.foreignZakatBaseHalalas, mix.zakatBaseHalalas);
  assert.equal(mix.saudiProfitHalalas + mix.foreignProfitHalalas, mix.netProfitHalalas);
  assert.equal(mix.saudiZakatBaseHalalas, 150_000_000); // 1,500,000 SAR
  assert.equal(mix.zakatDueHalalas, 3_750_000); // 37,500.00 SAR
  assert.equal(mix.foreignProfitHalalas, 48_000_000); // 480,000 SAR
  assert.equal(mix.citDueHalalas, 9_600_000); // 96,000.00 SAR
  assert.equal(mix.totalDueHalalas, 13_350_000); // 133,500.00 SAR

  // Gregorian 365-day adjustment: 2.5% * 365 / 354
  const greg = calc.calculateZakatCit({
    saudiPct: 100,
    netProfitSar: '1000000',
    zakatBaseSar: '1000000',
    calendarMode: 'gregorian'
  });
  assert.equal(greg.days, 365);
  assert.equal(greg.zakatDueHalalas, Math.round((100_000_000 * 25 * 365) / (1000 * 354)));
  assert.equal(greg.citDueHalalas, 0);

  // RHQ 0% CIT exemption & negative profit handling
  const rhq = calc.calculateZakatCit({
    saudiPct: 0,
    netProfitSar: '500000',
    zakatBaseSar: '1000000',
    rhqExempt: true
  });
  assert.equal(rhq.citDueHalalas, 0);
  const loss = calc.calculateZakatCit({ saudiPct: 0, netProfitSar: '-200000', zakatBaseSar: '100000' });
  assert.equal(loss.citDueHalalas, 0);

  // Zakat base builder floor = max(0, profit)
  const built = calc.buildZakatBaseHalalas('500000', '100000', '400000', '800000');
  assert.equal(built.rawBaseHalalas, 20_000_000);
  assert.equal(built.floorApplied, true);
  assert.equal(built.effectiveBaseHalalas, 80_000_000);

  // WHT 5% / 15% / 20% + reverse gross-up conservation
  const wht15 = calc.calculateWht({ whtAmountSar: '100000', whtDir: 'gross', whtCategory: 'royalties' });
  assert.equal(wht15.whtHalalas, 1_500_000);
  assert.equal(wht15.netHalalas, 8_500_000);
  assert.equal(wht15.whtHalalas + wht15.netHalalas, wht15.grossHalalas);

  const whtGrossUp = calc.calculateWht({ whtAmountSar: '80000', whtDir: 'net', whtCategory: 'management' });
  assert.equal(whtGrossUp.ratePct, 20);
  assert.equal(whtGrossUp.grossHalalas, 10_000_000);
  assert.equal(whtGrossUp.whtHalalas, 2_000_000);
  assert.equal(whtGrossUp.grossHalalas - whtGrossUp.whtHalalas, whtGrossUp.netHalalas);

  // CSV formula injection protection & state hash round-trip
  assert.equal(calc.escapeCsvCell('=CMD()'), '"\'=CMD()"');
  assert.equal(calc.escapeCsvCell('+123'), '"\'+123"');
  const h = calc.encodeStateHash({ mode: 'wht', whtAmountSar: '250000', whtDir: 'net', whtCategory: 'management', whtPaymentDate: '2026-05-20', whtTreatyEnabled: true, whtTreatyRate: 7 });
  const dec = calc.decodeStateHash(h);
  assert.equal(dec.mode, 'wht');
  assert.equal(dec.whtTreatyEnabled, true);
  assert.equal(dec.whtTreatyRate, 7);
  const hNoTreaty = calc.encodeStateHash({ mode: 'wht', whtAmountSar: '100000', whtDir: 'gross', whtCategory: 'consulting', whtPaymentDate: '2026-05-20', whtTreatyEnabled: false });
  const decNoTreaty = calc.decodeStateHash(hNoTreaty);
  assert.equal(decNoTreaty.whtTreatyEnabled, false);
  assert.equal(decNoTreaty.rhqExempt, false);
});

test('one portable file with same version and full license', () => {
  const html = read('offline.html');
  assert.equal(html,offlineHTML(),'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  const release = read('version.js').trim().match(/^const RELEASE = '(v(?:\d{3}|[1-9]\d{3,}))';$/)?.[1];
  assert.ok(release, 'Unrecognized version.js');
  assert.ok(html.includes(read('version.js').trim()));
  // Tag-aware HTML attribute check (R136/R147): ignores JS comments, strings, variable names (src) & Blob a.href = url.
  const homeUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/?$/;
  const feedbackUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?/;
  const staticHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => m.slice(0, m.indexOf('>') + 1))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const badRefs = [];
  for (const m of staticHtml.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase();
    for (const am of m[2].matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
      const val = (am[2] ?? am[3] ?? am[4] ?? '').trim();
      if (!val || val.startsWith('#') || val.startsWith('data:') || val.startsWith('blob:')) continue;
      if (tag === 'a' && am[1].toLowerCase() === 'href' && (homeUrlRe.test(val) || feedbackUrlRe.test(val))) continue;
      badRefs.push(`${tag}[${am[1]}=${val}]`);
    }
  }
  assert.deepEqual(badRefs, [], 'Unexpected external/local href or src in offline.html');
  assert.doesNotMatch(staticHtml, /google-site-verification/i);
  assert.doesNotMatch(html, /goatcounter/i);
  assert.match(html, /id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=[^"&]+&amp;lang=en"/);
  const indexHtml = read('index.html');
  const fbVerMatch = /https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"'<>]*?(?:\?|&amp;|&)v=(v\d{3,})/.exec(indexHtml);
  if (fbVerMatch) assert.equal(fbVerMatch[1], release, 'feedback ?v= must match version.js (R142)');
  assert.match(indexHtml, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="moreApps"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(indexHtml.replace(/<dialog\b[\s\S]*?<\/dialog>/, ''), /id="moreApps"|https:\/\/peterkuo\.github\.io\/webApps\//);
  assert.doesNotMatch(read('style.css'),/@import\b|url\(/i);
  assert.match(indexHtml, /href="\.\/offline.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {document:{
    addEventListener(type,fn) { if (type==='keydown') keydown=fn; },
    getElementById(id) { assert.equal(id,'offline');return {click(){calls++;}}; }
  }});
  for (const [ctrlKey,metaKey] of [[false,true],[true,false],[false,false]]) {
    keydown({ctrlKey,metaKey,key:'s',cancelable:true,preventDefault(){}});
  }
  assert.equal(calls,2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = {registration:{scope:'https://example.org/project/'},addEventListener(){}};
  runInNewContext(read('sw.js')+'\nfor (const f of files) seen.add(f);',
    { self, seen:files, importScripts(){}, RELEASE:'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [,url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url),url);
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope,'./');
  assert.equal(manifest.start_url,'./');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking','latest','updated','updateFailed','checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.equal(messages.ar.checkUpdate, 'التحقق من التحديثات وتثبيتها');
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
  assert.match(messages.ar.fixedVersion, /تلقائيًا حتى عند الاتصال/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true,false]) {
    const link = {href:'./offline.html'};
    const urls = [];
    runInNewContext(read('version.js')+'\n'+read('download.js'), {
      document:{getElementById:()=>link,addEventListener(){}},
      installedMode:true, window:{caches:{}}, navigator:{serviceWorker:{ready:Promise.resolve({scope:'https://example.org/app/'})}},
      caches:{match:async (url, options) => {
        assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
        return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
      }},
      URL:{createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; }}
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match:async () => version(installed),
    addAll:async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = {registration:{scope:'https://example.org/app/'},
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting(){}, clients:{claim(){}}};
  runInNewContext(read('sw.js'), {self, Request:class {},
    caches:{open:async () => cache, keys:async () => ['webapp:https://example.org/other/:manual']},
    fetch:async url => { calls.push(url); return version(online); }});
  let ready;
  const event = {waitUntil(p) { ready = p; }, ports:[{postMessage:n => replies.push(n)}]};
  for (const stage of ['install','activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2,3,4]) {
    events.message({...event, data:'check-and-update'});
    await ready;
  }
  assert.deepEqual(calls,['./version.js','./version.js','install','./version.js','install']);
  assert.deepEqual(replies,[2,3,null]);
  assert.equal(installed,3);
});

test('only a click checks for updates and work in progress prevents a reload', async () => {
  for (const busy of [false,true]) {
    let checks = 0, reloads = 0;
    const hint = {dataset:{text:"browserUpdates"}};
    const elements = {update:{}, updateStatus:{dataset:{}}, language:{addEventListener(){}},
      trash:{disabled:!busy}, undo:{disabled:true}};
    const document = {documentElement:{lang:'en'}, visibilityState:'visible',
      getElementById:id => elements[id], querySelector:q => q==='[data-text="browserUpdates"]' ? hint : q==='dialog' ? {open:true} : null};
    const active = {postMessage(message,[port]) {
      assert.equal(message,'check-and-update');
      checks++;
      port.postMessage(10);
    }};
    const navigator = {standalone:true,serviceWorker:{controller:active,register:async () => ({}), ready:Promise.resolve({active})}};
    runInNewContext(read('site.js'), {document, navigator, messages, RELEASE:'v009', count:busy ? 1 : 0,
      matchLanguage:() => null, URLSearchParams, MessageChannel, setTimeout, clearTimeout,
      location:{protocol:'https:', search:'', reload:() => reloads++}});
    assert.equal(hint.dataset.text,'updates');
    assert.equal(hint.textContent,messages.en.updates);
    assert.equal(checks,0);
    await elements.update.onclick();
    assert.equal(checks,1);
    assert.equal(reloads,busy ? 0 : 1);
    assert.equal(elements.updateStatus.textContent,messages.en.updated);
  }
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names', t => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.equal(Object.keys(names).length, 18);
  if (Object.values(names).every(name => name === '')) {
    return t.skip('Starter only. Fill all 18 names in tools/directory-names.json before publishing.');
  }
  validateDirectoryNames(names);
});

test('browser launches advance independently from installed windows, including offline retries',async()=>{
  const scope='https://example.org/app/';
  const events={}, state={manual:1,browser:1};
  let online=2, checks=0, broken=false;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const mode = key => key.split(':').at(-1);
  const caches = {
    open: async key=>({
      match:async()=>version(state[mode(key)]),
      addAll:async()=>{if(broken)throw Error('offline');state[mode(key)]=online;}
    }),
    match:async(file,{cacheName})=>new Response('<head></head><script src="./app.js"></script>'+state[mode(cacheName)])
  };
  const self={registration:{scope},addEventListener(k,fn){events[k]=fn;}};
  runInNewContext(read('sw.js'),{self,caches,Request:class {}, Response,URL,setTimeout,clearTimeout,
    fetch:async()=>{checks++;return version(online);}});
  async function open(search){
    let result;
    events.fetch({request:{url:scope+search,mode:'navigate',method:'GET'},respondWith(p){result=p;}});
    return (await result).text();
  }
  assert.match(await open('?lang=ja'),/navigator.standalone/);
  assert.match(await open('?__launch=installed'),/__assets=installed.*1$/);
  assert.equal(checks,0);
  assert.match(await open('?__launch=browser'),/__assets=browser.*2$/);
  assert.equal(checks,1);
  online=3;broken=true;
  assert.match(await open('?__launch=browser'),/__assets=browser.*2$/);
  assert.equal(checks,2);
  broken=false;
  assert.match(await open('?__launch=installed'),/__assets=installed.*1$/);
  assert.equal(checks,2);
  assert.match(await open('?__launch=browser'),/__assets=browser.*3$/);
  assert.deepEqual(state,{manual:1,browser:3});
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/sa-zakat-cit/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location:new URL(url), navigator:{onLine:online}, window:{self,top:frame ? {} : self},
      document, fetch:(u,options) => { hits.push([new URL(u),options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length,0);
    document.visibilityState = 'visible';
    for (let i=0; i<2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=ja&room=private#private','index.html']) {
    const hits = simulate(entry+suffix);
    assert.equal(hits.length,1);
    const [[u,options]] = hits;
    assert.equal(u.origin+u.pathname,'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()],['p','t','rnd']);
    assert.equal(u.searchParams.get('p'),'/sa-zakat-cit/');
    assert.equal(u.searchParams.get('t'),'sa-zakat-cit');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'origin');
  }
  for (const addr of ['file:///sa-zakat-cit/index.html','http://localhost/sa-zakat-cit/',
    'https://example.org/sa-zakat-cit/',entry+'other.html',entry+'offline.html',entry+'nested/']) {
    assert.equal(simulate(addr).length,0);
  }
  assert.equal(simulate(entry,false).length,0);
  assert.equal(simulate(entry,true,true).length,0);
});

test('history stays on demand, separate from offline files and automatic upgrades', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.match(page,/src="\.\/versions\.js"/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker,/\.\/history\//);
  assert.doesNotMatch(read('offline.html'),/id="versions"|\.\/history\/|src="\.\/versions\.js"/);
  for (const t of Object.values(messages)) {
    for (const key of ['pastTitle','pastCurrent','pastHint','openPast','savePast','pastAll',
        'pastLoading','pastEmpty','pastUnavailable']) assert.ok(t[key]?.trim(),key);
  }
});

test('archive index is complete, newest first, with isolated, fixed, licensed copies', () => {
  const rows = JSON.parse(read('history/index.json'));
  const blocked = JSON.parse(read('tools/blocked-versions.json'));
  assert.ok(Array.isArray(rows) && Array.isArray(blocked));
  const files = ['index.json'];
  let previous = Infinity;
  for (const version of blocked) assert.match(version,/^v\d{3,}$/);
  for (const {version,date,commit} of rows) {
    assert.match(version,/^v\d{3,}$/);
    assert.ok(!blocked.includes(version),version+' is blocked');
    assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
    assert.match(commit,/^[0-9a-f]{40}$/);
    const number = Number(version.slice(1));
    assert.ok(number>0 && number<previous);
    previous = number;
    const file = version+'.html';
    files.push(file);
    const html = read('history/'+file);
    assert.ok(html.includes("const RELEASE = '"+version+"';"));
    assert.match(html,/Content-Security-Policy.*default-src 'none'/);
    assert.match(html,/MIT License/);
    assert.doesNotMatch(html,/serviceWorker|goatcounter|sessionStorage|\bfetch\s*\(/i);
    for (const call of html.matchAll(/(?:localStorage\.\w+|indexedDB\.open)\((.*)/g)) {
      assert.ok(call[1].startsWith("'archive:sa-zakat-cit:"+version+":' + "),file);
    }
  }
  assert.deepEqual(readdirSync('history').sort(),files.sort());
});

test('calculator-kit single-engine parity, SA-ZAKAT-CIT-P1-001 guard, Arabic numerals, and v1<->v2 rollback', () => {
  // SA-ZAKAT-CIT-P1-001: ownership % outside [0, 100] must retract instead of clamping to 100%
  for (const badPct of ['110', '100.1', '-0.1', 'abc', '', '50.25']) {
    const r = calc.calculateZakatCit({ saudiPct: badPct });
    assert.equal(r.ok, false, `Expected rejection for saudiPct=${JSON.stringify(badPct)}`);
    assert.equal(r.errorField, 'saudiPct');
  }
  assert.equal(calc.calculateZakatCit({ saudiPct: '100.0' }).zakatDueHalalas, 6_250_000);
  assert.equal(calc.calculateZakatCit({ saudiPct: '0' }).citDueHalalas, 24_000_000);

  // LAW-SPEC 2026 spot check 4 (Gregorian 365d exact 2.5% * 365/354)
  assert.equal(calc.calculateZakatCit({
    saudiPct: '100', zakatBaseSar: '1000000', netProfitSar: '1000000', calendarMode: 'gregorian'
  }).zakatDueHalalas, 2_577_684);

  // Invalid custom dates & >730d period & invalid WHT calendar dates retract strictly
  assert.equal(calc.calculateZakatCit({ calendarMode: 'custom', periodStart: '2026-05-01', periodEnd: '2026-04-01' }).ok, false);
  assert.equal(calc.calculateZakatCit({ calendarMode: 'custom', periodStart: '2024-01-01', periodEnd: '2025-12-31' }).ok, false);
  assert.equal(calc.calculateZakatCit({ calendarMode: 'custom', periodStart: '2026-02-30', periodEnd: '2026-03-31' }).ok, false);
  assert.equal(calc.calculateWht({ whtPaymentDate: '2026-02-30' }).ok, false);
  assert.equal(calc.whtDeadlineUtc('2026-02-30', true), null);

  // Unambiguous Arabic-Indic digits & separators normalize cleanly while malformed strings still fail
  assert.equal(calc.parseSarToHalalas('١٬٢٠٠٬٠٠٠٫٥٠', -1, false), 120_000_050);
  assert.equal(calc.parseSarToHalalas('12,00', -1, false), -1);
  assert.equal(calc.parseSarToHalalas('100.123', -1, false), -1);

  // Symmetric HALF_UP split conservation even on negative half-halala ties
  const negTie = calc.calculateZakatCit({ saudiPct: '50', zakatBaseSar: '0', netProfitSar: '-9004429.07' });
  assert.equal(negTie.foreignProfitHalalas + negTie.saudiProfitHalalas, negTie.netProfitHalalas);
  assert.equal(negTie.foreignProfitHalalas, -450_221_454);
  assert.equal(negTie.citDueHalalas, 0);

  // Non-destructive v1 <-> v2 bidirectional rollback drill using compiled CalculatorKit
  const CK = createRequire(import.meta.url)('../calc-kit.js');
  const map = new Map([[calc.STORAGE_KEYS.legacyState, JSON.stringify({ ...calc.DEFAULT_STATE, saudiPct: 75, netProfitSar: '2000000' })]]);
  const adapter = {
    get: k => map.has(k) ? map.get(k) : null,
    set: (k, v) => { map.set(k, String(v)); return true; },
    remove: k => { map.delete(k); return true; }
  };
  const store = CK.createRevisionSafeStorage({
    appId: 'sa-zakat-cit',
    legacyKey: calc.STORAGE_KEYS.legacyState,
    v2Key: calc.STORAGE_KEYS.stateV2,
    targetSchemaVersion: 2,
    defaultState: { ...calc.DEFAULT_STATE, schemaVersion: 2, saudiPct: String(calc.DEFAULT_STATE.saudiPct) },
    validateV2: calc.isValidPersistedV2,
    transformV1ToV2: calc.transformV1ToV2,
    projectV2ToV1: calc.projectV2ToV1,
    adapter
  });
  const m1 = store.load();
  assert.equal(m1.status, 'migrated-v1-to-v2');
  assert.equal(m1.state.saudiPct, '75');
  const s1 = store.save({ ...m1.state, saudiPct: '50', rhqExempt: true });
  assert.equal(s1.saved, true);
  assert.equal(s1.mirrorSaved, true);
  // Simulate rollback to v1 & edit on v1, then re-upgrade to v2
  const v1Mirrored = JSON.parse(map.get(calc.STORAGE_KEYS.legacyState));
  assert.equal(v1Mirrored.saudiPct, 50);
  assert.equal(v1Mirrored.rhqExempt, true);
  map.set(calc.STORAGE_KEYS.legacyState, JSON.stringify({ ...v1Mirrored, zakatBaseSar: '3333000' }));
  map.delete(calc.STORAGE_KEYS.stateV2);
  const m2 = store.load();
  assert.equal(m2.status, 'migrated-v1-to-v2');
  assert.equal(m2.state.zakatBaseSar, '3333000');
  assert.equal(m2.state.saudiPct, '50');
  assert.equal(m2.state.rhqExempt, true);

  // Confirm offline.html includes calc-kit & calc-descriptor and sw.js precaches them
  const offline = read('offline.html');
  assert.ok(offline.includes('CalculatorKit') && offline.includes('CalculatorDescriptor'));
  assert.ok(read('sw.js').includes("'./calc-kit.js'") && read('sw.js').includes("'./calc-descriptor.js'"));
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html,version,license),/Content-Security-Policy/);
  assert.throws(()=>fixedHTML(html.replace('</body>','<script>fetch(url)</script></body>'),version,license));
  assert.throws(()=>fixedHTML(html,version,''));
  assert.throws(()=>fixedHTML(html.replace('</body>','<script>localStorage.clear()</script></body>'),version,license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = {registration:{scope:'https://example.org/project/'},addEventListener(){}};
  runInNewContext(read('sw.js')+'\nfor (const f of files) seen.add(f);',
    { self, seen:files, importScripts(){}, RELEASE:'test' });
  for (const [,url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    const rel = f.replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('qr.js helper must be called directly instead of QrEncode.encodeQR', () => {
  if (!existsSync('qr.js')) return;
  const targets = ['index.html', ...readdirSync('.').filter(f => f.endsWith('.js') && f !== 'qr.js')];
  for (const file of targets) {
    assert.doesNotMatch(read(file), /\bQrEncode\.encodeQR\b/, file + ' must call QrEncode(url, ...) directly');
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});
