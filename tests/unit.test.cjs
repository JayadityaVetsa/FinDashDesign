require('./load-typescript.cjs');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { SaveQueue } = require('../lib/saveQueue.ts');
const { ApiClient } = require('../lib/apiClient.ts');
const { getQuote } = require('../lib/finnhub.ts');
const { createPresetDashboard } = require('../lib/widgetConfig.ts');
const { widgets, holdings } = require('../lib/server/validation.ts');
const { getDatabase, initializeWorkspace, listDashboards, getUserProfile } = require('../lib/server/database.ts');
const { hashPassword, checkPassword, createSession, sessionFromToken, tokenHash, assertSameOrigin } = require('../lib/server/security.ts');
const { startPostgresGateway } = require('./postgres-gateway.cjs');
const { publicAnalyticsUrl } = require('../lib/publicAnalytics.ts');
const { demoWidgets } = require('../lib/demoData.ts');
let gateway;
before(async () => { process.env.FINDASH_KEY_SECRET='a'.repeat(64); gateway = await startPostgresGateway(); process.env.DATABASE_URL = gateway.url; });
after(async () => { await gateway.close(); });

test('public demo uses isolated fixtures with no provider requests; a demo-looking key stays a real credential outside demo mode', async () => {
  const original = global.fetch;
  let calls = 0;
  global.fetch = async () => { calls++; return new Response('{}', { status: 401 }); };
  try {
    const demo = new ApiClient({ apiKey: 'sample-data', demo: true });
    const quote = await demo.getQuote('AAPL');
    assert.ok(quote.c > 0);
    const candles = await demo.getCandle('AAPL', 'D', 1000, 5000);
    assert.equal(candles.c.length, candles.t.length);
    assert.equal(candles.t[0], 1000);
    assert.equal(candles.t.at(-1), 5000);
    assert.equal((await demo.searchSymbol('Apple'))[0].symbol, 'AAPL');
    assert.ok((await demo.getCompanyNews('AAPL','2026-01-01','2026-02-01'))[0].headline.startsWith('Sample:'));
    assert.equal(calls, 0);
    quote.c = -1;
    assert.ok((await demo.getQuote('AAPL')).c > 0);
    await assert.rejects(new ApiClient({ apiKey: 'sample-data' }).getQuote('AAPL'), /INVALID_KEY/);
    assert.equal(calls, 1);
    const layout = demoWidgets();
    layout[0].settings.tickers.push('CHANGED');
    assert.ok(!demoWidgets()[0].settings.tickers.includes('CHANGED'));
  } finally { global.fetch = original; }
});

test('analytics drops private paths and strips public query strings and fragments', () => {
  assert.equal(publicAnalyticsUrl('https://example.com/demo?key=secret#private'), 'https://example.com/demo');
  assert.equal(publicAnalyticsUrl('https://example.com/login?email=private@example.com'), 'https://example.com/login');
  for (const path of ['/dashboard','/onboarding','/api/workspace','/auth/callback','/clear-storage'])
    assert.equal(publicAnalyticsUrl('https://example.com'+path), null);
  assert.equal(publicAnalyticsUrl('not a url'), null);
});

test('dashboard switching does not cancel another dashboard save', async () => {
  const writes = [];
  const queue = new SaveQueue(async (id, value) => writes.push([id, value]), assert.fail, () => {}, 10000);
  queue.schedule('first', [1]); queue.schedule('second', [2]); queue.schedule('first', [3]);
  assert.equal(await queue.flushAll(), true);
  assert.deepEqual(writes.sort(), [['first', [3]], ['second', [2]]]);
  assert.equal(queue.busy, false);
});
test('writes to a dashboard are serialized and failures retain the latest edits', async () => {
  let release;
  let calls = 0;
  const writes = [];
  const queue = new SaveQueue(async (_id, value) => {
    calls++; writes.push(value);
    if (calls === 1) await new Promise(resolve => { release = resolve; });
    if (calls === 2) throw new Error('offline');
  }, () => {}, () => {}, 10000);
  queue.schedule('board', 1); const first = queue.flush('board');
  await Promise.resolve();
  queue.schedule('board', 2); release();
  assert.equal(await first, false); assert.equal(queue.busy, true);
  queue.schedule('board', 3);
  assert.equal(await queue.flushAll(), true);
  assert.deepEqual(writes, [1, 2, 3]);
});
test('invalid API keys cannot pass validation using another credential cache', async () => {
  const original = global.fetch;
  const storage = new Map();
  global.window = { localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) } };
  let calls = 0;
  global.fetch = async url => {
    calls++;
    if (new URL(url).searchParams.get('token') === 'invalid') return new Response('{}', { status: 401 });
    return Response.json({ c: 100, d: 1, dp: 1, h: 101, l: 99, o: 99, pc: 99, t: 1 });
  };
  try {
    await new ApiClient({ apiKey: 'valid' }).getQuote('AAPL');
    await assert.rejects(new ApiClient({ apiKey: 'invalid' }).getQuote('AAPL'), /INVALID_KEY/);
    await new ApiClient({ apiKey: 'valid' }).getQuote('AAPL');
    assert.equal(calls, 2);
    assert.ok([...storage.keys()].every(key => !key.includes('valid')));
    global.fetch = async () => Response.json({});
    await assert.rejects(getQuote('INVALID', 'valid'), /No quote data/);
  } finally { global.fetch = original; delete global.window; }
});
test('chosen preset determines the initial workspace; validation rejects malformed data', () => {
  const focused = createPresetDashboard('focused');
  const portfolio = createPresetDashboard('portfolio');
  assert.equal(focused.name, 'Focused');
  assert.equal(portfolio.widgets[0].type, 'portfolio');
  assert.notDeepEqual(focused.widgets, portfolio.widgets);
  assert.equal(widgets(focused.widgets).length, focused.widgets.length);
  assert.throws(() => widgets([{ ...focused.widgets[0], w: -1 }]));
  assert.throws(() => holdings([{ id: 'x', ticker: 'AAPL', quantity: -1, avgCost: 10 }]));
  assert.deepEqual(holdings([]), []);
});
test('workspace initialization is atomic, retry-safe and user-scoped', async () => {
  const db = await getDatabase();
  for (const uid of ['alice', 'bob']) {
    await db.query('INSERT INTO findash_users (id,email,password_hash) VALUES ($1,$2,$3)', [uid,uid+'@example.com','test']);
    await db.query('INSERT INTO findash_profiles (id) VALUES ($1)', [uid]);
  }
  const seeds = [createPresetDashboard('focused')];
  const [first,retry] = await Promise.all([initializeWorkspace('alice', seeds, 'key'),initializeWorkspace('alice', seeds, 'key')]);
  assert.deepEqual(first.map(b => b.id), retry.map(b => b.id));
  assert.equal((await getUserProfile('alice')).onboarding_completed, true);
  assert.deepEqual(await listDashboards('bob'), []);
  assert.deepEqual((await getUserProfile('alice')).portfolio_holdings, []);
  await assert.rejects(initializeWorkspace('bob', [seeds[0], { name:null,widgets:[] }], 'key'));
  assert.deepEqual(await listDashboards('bob'), []);
  assert.equal((await getUserProfile('bob')).onboarding_completed, false);
});
test('passwords and session tokens are hashed; logout revokes access; CSRF is rejected', async () => {
  const hash = await hashPassword('correct horse battery');
  assert.notEqual(hash, 'correct horse battery');
  assert.equal(await checkPassword('correct horse battery', hash), true);
  assert.equal(await checkPassword('incorrect password', hash), false);
  const token = await createSession('alice');
  assert.equal((await sessionFromToken(token)).user.id, 'alice');
  const db = await getDatabase();
  assert.notEqual((await db.query('SELECT token_hash FROM findash_sessions'))[0].token_hash, token);
  await db.query('DELETE FROM findash_sessions WHERE token_hash=$1', [tokenHash(token)]);
  assert.equal(await sessionFromToken(token), null);
  assert.throws(() => assertSameOrigin(new Request('http://localhost/api/auth', { headers: { origin: 'https://attacker.example' } })));
});

const {blank,validBook,parsePrices,forecast,change,library}=require('../lib/research.ts');
const {seal,openKey}=require('../lib/server/provider.ts');
test("historical sources, five-year statements and incomplete reports",()=>{
 assert.equal(library.length,10);
 assert.equal(change(library[0]).toFixed(2),"2.02");
 for(const report of library){
  assert.ok(report.source.includes(report.accession));
  assert.equal(report.sales.length,3);
 }
 const result=forecast(391035,{growth:5,margin:30});
 assert.equal(result[0].revenue,410586.75);
 assert.equal(forecast(245122,{growth:5.1,margin:44.6})[4].revenue.toFixed(1),"314337.3");
 for(const [index,row] of result.entries()){
  assert.equal(row.opening,index?result[index-1].cash:0);
  assert.equal(row.cash,row.opening+row.net);
 }
 const book=blank();assert.equal(validBook(book),true);
 book.pages[0].report={...book.pages[0].report,source:"javascript:alert(1)"};
 assert.equal(validBook(book),false);
});
test("price imports reject duplicates, future dates and currency mismatches",()=>{
 const header="ticker,price,date,currency\n";
 assert.equal(parsePrices(header+"aapl,12.50,2024-01-31,USD")[0].price,12.5);
 for(const row of ["A,0,2024-02-10,USD","A,5,2024-02-31,USD","A,5,2099-12-01,USD","A,2,2024-03-01,EUR","A,1,2024-03-01,USD\nA,2,2024-04-01,USD"])
   assert.throws(()=>parsePrices(header+row));
});
test("provider credentials stay bound to the owner",()=>{
 const value=seal("private credential","user-a");
 assert.ok(!value.includes("private credential"));
 assert.equal(openKey(value,"user-a"),"private credential");
 assert.throws(()=>openKey(value,"user-b"));
});

test("research templates allow independent tasks and reject malformed saved content",()=>{
  const {fromTemplate}=require("../lib/research.ts");
  const a=fromTemplate(library[0],"memo");
  const b=fromTemplate(library[0],"memo");
  a.tasks[0].done=true;
  assert.equal(b.tasks[0].done,false);
  const good=page=>validBook({selected:page.id,pages:[page]});
  assert.ok(good(a));
  assert.equal(good({...a,archived:true}),false);
  assert.equal(good({...a,archived:"no"}),false);
  assert.equal(good({...a,cover:"nonsense"}),false);
  assert.equal(good({...a,tasks:[{label:"Read",done:"yes"}]}),false);
  assert.equal(good({...a,tasks:Array(51).fill(a.tasks[0])}),false);
  assert.equal(good({...a,tasks:[null]}),false);
  assert.ok(good(fromTemplate(library[1],"model")));
  assert.equal(fromTemplate(library[1],"model").order.includes("Python"),true);
});

test("bulk issuer search, watchlist, and historical model persistence",()=>{
 const {findCompanies,reportFor,tickerCount,modelCount}=require("../lib/directory.ts");
 const {page}=require("../lib/research.ts");
 assert.ok(tickerCount>9000&&modelCount>2000);
 assert.equal(findCompanies(" $anet ")[0].ticker,"ANET");
 assert.equal(findCompanies("Oracle")[0].ticker,"ORCL");
 assert.equal(findCompanies("BRK.B")[0].ticker,"BRK-B");
 const a=reportFor("anet"), o=reportFor("orcl");
 assert.equal(a.cik,"1596532");assert.equal(o.cik,"1341439");
 assert.ok(a.sales.length===3&&a.sales.every(x=>x>0));
 if(a.year===2025){assert.deepEqual(a.sales,[5860.2,7003.1,9005.7]);assert.equal(a.income,3856.1)}
 if(o.year===2026){assert.deepEqual(o.sales,[52961,57399,67357]);assert.equal(o.income,20606)}
 const book={pages:[{...page(a),peer:"ORCL"}],selected:"ANET",tracked:[{ticker:"ORCL",price:136,date:"2025-02-12"}]};
 assert.ok(validBook(book));
 assert.equal(validBook({...book,tracked:[...book.tracked,...book.tracked]}),false);
 assert.equal(validBook({...book,tracked:[{ticker:"<script>"}]}),false);
 assert.equal(validBook({...book,tracked:[{ticker:"ORCL",price:2,date:"2025-02-29"}]}),false);
 assert.equal(reportFor("XYZZUNVERIFIED"),undefined);
 for(const [ticker] of require("../backend/src/main/resources/catalog.json").entries){
   const r=reportFor(ticker);if(!r)continue;
   assert.ok(validBook({pages:[page(r)],selected:ticker}),ticker);
   assert.ok(r.source.includes(r.accession));
 }
});
test("constant free cash flow perpetuity, sensitivity and invalid inputs",()=>{
 const {dcf,initialValuation}=require("../lib/research.ts");
 const c={growth:0,margin:20},a={discount:10,terminal:0,reinvest:0};
 const v=dcf(100,c,a);
 assert.ok(Math.abs(v.value-158)<1e-9);
 assert.ok(dcf(100,c,{...a,discount:11}).value<v.value);
 assert.equal(dcf(100,c,{...a,discount:5,terminal:5}),null);
 assert.equal(dcf(100,{...c,margin:-5},a),null);
 const book=blank();book.pages[0].valuation={...initialValuation,reinvest:101};
 assert.equal(validBook(book),false);
});

test("legacy layouts retain their chart and new text blocks validate independently",()=>{
 const {blockOrder}=require("../lib/research.ts");
 const book=blank(),p=book.pages[0];
 assert.deepEqual(blockOrder(p),["Chart","Model","Notes"]);
 const key="Text-"+require("node:crypto").randomUUID();
 p.layoutVersion=2;p.order=[key,"Notes"];p.texts={[key]:{title:"Risks",body:"Margins"}};
 assert.ok(validBook(book));
 assert.deepEqual(blockOrder(p),[key,"Notes"]);
 p.order.push(key);
 assert.equal(validBook(book),false);
 p.order.pop();p.texts[key].body="x".repeat(20001);
 assert.equal(validBook(book),false);
 delete p.texts[key];
 assert.equal(validBook(book),false);
});

test("updated Apple snapshot, optional equity bridge and report boundaries", () => {
  const {fromTemplate, dcf, initialValuation} = require("../lib/research.ts");
  const {researchReport} = require("../lib/researchReport.ts");
  const r = blank().pages[0].report;
  assert.ok(r.year >= 2026);
  if (r.year === 2026) {
    assert.deepEqual(r.sales, [391035,416161,478834]);
    assert.equal(r.income,158063);
  }
  const p = fromTemplate(r, "pitch");
  p.code = "private-code";
  p.valuation = {...initialValuation, tax: 25, cash: 40, debt: 10, shares: 2};
  assert.ok(validBook({pages:[p],selected:p.id}));
  const v = dcf(100, {growth:0,margin:20},p.valuation);
  assert.equal(v.flows[0].cash,10.5);
  assert.equal(v.perShare,(v.value+30)/2);
  assert.equal(dcf(100,p.cases[0],initialValuation).equity,null);
  const report = researchReport(p);
  assert.ok(report.markdown.includes(r.source));
  assert.ok(!report.markdown.includes(p.code));
  assert.equal(report.csv.split("\r\n").length,14);
  assert.match(report.summary[0],/per share/);
  p.valuation.shares = 0;
  assert.equal(validBook({pages:[p],selected:p.id}),false);
});
test("missing and extreme margins need explicit input per case even on legacy pages",()=>{
  const {fromTemplate,needsMargin} = require("../lib/research.ts");
  const {researchReport} = require("../lib/researchReport.ts");
  for (const income of [null,-200,200]) {
    const p = fromTemplate({...library[0],sales:[90,95,100],income},"pitch");
    assert.equal(p.cases[0].margin,0);
    p.cases[0].margin=15;
    assert.ok(needsMargin(p.report,p.cases[0]));
    assert.equal(researchReport(p).cases[0].value,null);
    p.cases[0].marginConfirmed=true;
    assert.ok(researchReport(p).cases[0].value);
    assert.equal(researchReport(p).cases[1].value,null);
  }
});

test("blog calculators reproduce the examples and flag misleading inputs", () => {
  const {calculators} = require("../app/blog/calculators.ts");
  const result = slug => calculators[slug].result;
  assert.match(result("how-to-calculate-free-cash-flow")([145097,9041]), /136,056/);
  assert.match(result("how-to-calculate-free-cash-flow")([145097,-9041]), /positive/);
  assert.match(result("what-is-a-good-pe-ratio")([60,3]), /20×/);
  assert.match(result("what-is-a-good-pe-ratio")([60,0]), /not meaningful/);
  assert.match(result("how-to-calculate-cagr")([80,125,3]), /16.04%/);
  assert.match(result("how-to-calculate-cagr")([0,125,3]), /positive/);
  assert.match(result("gross-margin-vs-operating-margin")([120,66,42]), /45%.*10%/);
});
