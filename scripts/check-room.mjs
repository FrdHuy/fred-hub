// 3D 小屋（#/room）的检查：配置里的物件和模块都存在、Three.js 自托管文件齐全、没有引用任何外部源。
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { readRoute } from '../dist/router.js';
import { objects, mood, MEMORIES } from '../dist/room/config.js';
import { deriveKey, sealJSON, openJSON, exportKey, importKey } from '../dist/room/vault.js';
import { dayCount, nextAnniversary } from '../dist/room/memory.js';
import { stampIds, upsert, remove, listOf, toParagraphs } from '../dist/room/edits.js';
import { BEDS, inBed, holesOf, stageOf, grownStage, rebloomDays, yearsOf, speciesOf, memorialPlants, gardenPlants, pottedPlants, gardenHoles, needFor, settle, speciesFor, plant, openPack, rollPack, unlockedOf, cut, move, pot, unpot, dig, unseenFor, markSeen, dailyDue, claimDaily, dropsOf, claimDrop, rewardsOf, milestonesOf, recall, water, wateredBy, wateredToday, catalogOf, visitorOf, claimGift, journalOf } from '../dist/room/growth.js';
import { FLORA, available } from '../dist/room/flora.js';
import { parseList, parseLetter, parseDays } from './seal-memories.mjs';

assert.deepEqual(readRoute('#/room'), { type: 'room' });
assert.deepEqual(readRoute('#/'), { type: 'home' }, 'the collection rail stays the home page');
// 物件装的是回忆（2026-10-14 起小屋是两个人的小屋，不再通向模块）。
for (const entry of objects) {
  assert.ok(existsSync(`dist/room/objects/${entry.object}.js`), `${entry.object}: 没有这个物件造型`);
  assert.ok(entry.label, `${entry.object}: 缺 label`);
  assert.ok(Array.isArray(entry.at) && entry.at.length === 3 && entry.at.every(Number.isFinite), `${entry.object}: at 应为 [x, y, z]`);
  if (entry.wall) assert.ok(['west', 'north', 'east', 'south'].includes(entry.wall), `${entry.object}: wall 应为 west / north / east / south`);
  assert.ok(entry.action === 'unlock' || MEMORIES.includes(entry.memory), `${entry.object}: memory 应为 ${MEMORIES.join(' / ')}，或 action: 'unlock'`);
  assert.ok(!entry.module, `${entry.object}: 小屋的物件不再通向模块`);
}
assert.equal(objects.filter(entry => entry.action === 'unlock').length, 1, '要有且只有一把钥匙（门垫）');
const panelSource = readFileSync('dist/room/panel.js', 'utf8');
for (const kind of MEMORIES) assert.ok(new RegExp(`\\b${kind}[(:]`).test(panelSource), `panel.js 的 SHOW 里没有 ${kind}`);
const registry = readFileSync('dist/room/objects/index.js', 'utf8');
for (const entry of objects) assert.ok(registry.includes(`./${entry.object}.js`), `${entry.object}: 没在 objects/index.js 登记`);
assert.ok(readFileSync('dist/room/lights.js', 'utf8').includes(`${mood}:`), `lights.js 里没有 ${mood} 这个时刻预设`);

// 每个时刻 / 天气预设都有切换图标。
const lightsSource = readFileSync('dist/room/lights.js', 'utf8'), bar = readFileSync('dist/room/moodbar.js', 'utf8');
const moodNames = [...lightsSource.slice(lightsSource.indexOf('export const MOODS'), lightsSource.indexOf('const LAMPS')).matchAll(/^  (\w+): \{$/gm)].map(m => m[1]);
assert.ok(moodNames.length >= 6 && moodNames.includes(mood), '时刻预设不全');
for (const name of moodNames) assert.ok(new RegExp(`^  ${name}: '`, 'm').test(bar), `moodbar.js 里没有 ${name} 的图标`);
const vendor = 'dist/vendor/three-0.170.0';
for (const file of ['three.module.min.js', 'LICENSE', 'addons/controls/OrbitControls.js', 'addons/postprocessing/EffectComposer.js', 'addons/postprocessing/UnrealBloomPass.js', 'addons/postprocessing/OutputPass.js']) assert.ok(existsSync(`${vendor}/${file}`), `${file}: 运行 node scripts/vendor-three.mjs`);
const sources = [...readdirSync('dist/room').filter(f => f.endsWith('.js')).map(f => `dist/room/${f}`), ...readdirSync('dist/room/objects').map(f => `dist/room/objects/${f}`)];
for (const file of sources) {
  assert.equal(spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' }).status, 0, file);
  const text = readFileSync(file, 'utf8');
  assert.ok(!/https?:\/\//.test(text), `${file}: 不能引用外部地址`);
  assert.ok(!/from\s+'three'/.test(text), `${file}: 从 ./three.js 导入，不用裸模块名`);
}
for (const file of readdirSync(`${vendor}/addons`, { recursive: true }).filter(f => f.endsWith('.js'))) assert.ok(!/from\s+'three'/.test(readFileSync(`${vendor}/addons/${file}`, 'utf8')), `${file}: 仍在用裸模块名 three`);
// 降级：静态截图在；判断设备和静态版的代码不能依赖 Three.js（否则低端设备还是要下载它）。
assert.ok(existsSync('dist/room/fallback.jpg'), '缺静态截图 dist/room/fallback.jpg');
for (const file of ['enter.js', 'quality.js', 'flat.js', 'config.js', 'vault.js', 'memory.js', 'growth.js', 'flora.js']) assert.ok(!/from\s+'\.\/(three|index|scene|kit)\.js'/.test(readFileSync(`dist/room/${file}`, 'utf8')), `${file}: 不能静态导入 3D 代码`);
assert.ok(readFileSync('dist/main.js', 'utf8').includes('./room/enter.js'), 'main.js 通过 enter.js 进小屋');
const html = readFileSync('dist/index.html', 'utf8');
assert.ok(html.includes('id="room-view"') && html.includes('./room/style.css'));
assert.ok(!/unpkg|jsdelivr|googleapis|gstatic/.test(html + readFileSync('dist/main.js', 'utf8')), '不使用国内不稳定的外部源');

// 回忆：加密往返、错的暗号打不开、记住的钥匙能还原；仓库里只有密文；原文文件夹不进仓库。
const salt = 'AAAAAAAAAAAAAAAAAAAAAA==', key = await deriveKey('  Our Little  Cabin ', salt, 1000), sealed = await sealJSON(key, { letters: [{ title: '你好' }] });
assert.deepEqual(await openJSON(await deriveKey('our little cabin', salt, 1000), sealed), { letters: [{ title: '你好' }] }, '暗号不计较大小写和多余空格');
assert.equal(await openJSON(await deriveKey('someone else', salt, 1000), sealed), null, '错的暗号返回 null');
assert.deepEqual(await openJSON(await importKey(await exportKey(key)), sealed), { letters: [{ title: '你好' }] }, '记住的钥匙');
assert.equal(dayCount('2025-01-01', new Date(2025, 0, 1)), 1); assert.equal(dayCount('2025-01-01', new Date(2026, 0, 1)), 366);
assert.deepEqual(nextAnniversary('2025-01-01', new Date(2025, 11, 31)), { days: 1, years: 1 }); assert.deepEqual(nextAnniversary('2025-01-01', new Date(2026, 0, 1)), { days: 0, years: 1 });
assert.deepEqual(parseList('# 注释\n2025-03-15 京都 ｜ 樱花\n海边\n'), [{ date: '2025-03-15', title: '京都', note: '樱花' }, { date: '', title: '海边', note: '' }]);
assert.deepEqual(parseLetter('标题：你好\n来自：Fred\n\n第一段\n\n第二段\n', 'x.md'), { title: '你好', date: '', from: 'Fred', paragraphs: ['第一段', '第二段'] });
assert.deepEqual(parseDays('在一起：2025-01-01\n2025-03-15 旅行\n2024-11-03 见面\n').timeline.map(t => t.title), ['见面', '旅行']);
// 花园：只看天数、不会死；纪念花来自时间线；种子包（随机、多半是新品种、开花才揭晓）和种子（自选已解锁的）；打理；结籽；集齐奖励。
assert.equal(FLORA.length, 31); assert.equal(new Set(FLORA.map(f => f.id)).size, 31, '品种 id 不重复');
const flowerShapes = readFileSync('dist/room/flowers.js', 'utf8');
for (const f of FLORA) { assert.ok(new RegExp(`^  ${f.family}: `, 'm').test(flowerShapes), `${f.id}: flowers.js 里没有 ${f.family} 造型`); assert.ok(f.colors.length && f.rare && f.days > 0 && f.words, `${f.id}: 颜色 / 稀有色 / 天数 / 花语不全`); }
assert.ok(FLORA.some(f => f.limit?.kind === 'festival') && FLORA.some(f => f.limit?.kind === 'anniversary') && FLORA.some(f => f.limit?.kind === 'night'));
for (const season of ['春', '夏', '秋', '冬']) assert.ok(FLORA.filter(f => f.limit?.kind === 'season' && f.limit.label === season).length >= 3, `${season}季限定至少 3 种`);
const byId = id => FLORA.find(f => f.id === id);
assert.ok(available(byId('cosmos'), { today: new Date(2026, 9, 1) }) && !available(byId('cosmos'), { today: new Date(2026, 5, 1) }), '季节限定看月份');
assert.ok(available(byId('heartrose'), { today: new Date(2027, 1, 14) }) && !available(byId('heartrose'), { today: new Date(2027, 2, 14) }), '情人节');
assert.ok(available(byId('orchid'), { today: new Date(2027, 1, 6) }) && !available(byId('orchid'), { today: new Date(2027, 5, 6) }), '春节查表');
assert.ok(available(byId('concord'), { today: new Date(2027, 0, 2), since: '2025-01-01' }) && !available(byId('concord'), { today: new Date(2027, 3, 2), since: '2025-01-01' }), '纪念日那一周');
assert.ok(available(byId('epiphyllum'), { today: new Date(2026, 0, 1, 22) }) && !available(byId('epiphyllum'), { today: new Date(2026, 0, 1, 12) }), '晚上才能种');
assert.deepEqual([1, 2, 3, 9, 10, 29, 30, 4000].map(stageOf), ['mound', 'mound', 'sprout', 'sprout', 'bud', 'bud', 'bloom', 'bloom'], '纪念花只看天数，之后一直开着');
assert.deepEqual([1, 2, 4, 5, 9.5, 10, 400].map(g => grownStage(g, 10)), ['mound', 'sprout', 'sprout', 'bud', 'bud', 'bloom', 'bloom']);
assert.equal(grownStage(5, 5), 'bloom'); assert.equal(grownStage(5, 25), 'sprout', '每种花开花的快慢不一样');
assert.deepEqual([1, 365, 366, 731].map(yearsOf), [0, 0, 1, 2]);
const allHoles = BEDS.flatMap(holesOf); assert.ok(allHoles.every(([x, z]) => inBed(x, z, 0)) && new Set(allHoles.map(String)).size === allHoles.length, '坑都在花圃里、不重叠');
assert.equal(gardenHoles(1).length, 16); assert.equal(gardenHoles(3).length, 25); assert.equal(gardenHoles(8).length, 40);
assert.equal(speciesOf({ date: '2025-01-01', title: '一株向日葵' }), 'sunflower'); assert.equal(speciesOf({ date: '2025-01-01', title: '见面', species: 'rose' }), 'rose');
const day = new Date(2026, 5, 10);                                    // 6 月：只有夏季限定能种
const memo = memorialPlants({ days: { timeline: [{ date: '2025-01-01', title: '在一起', note: '' }, { date: '2027-01-01', title: '还没到', note: '' }] } }, day);
assert.deepEqual(memo.map(p => [p.title, p.stage, p.memorial]), [['在一起', 'bloom', true]], '还没到的日子不种');
assert.equal(needFor(2), 20); assert.equal(needFor(3), 60);
// 旧规则攒的种子换过来；之后升级送种子包、每 10 心意送一颗种子。
let farm = { people: ['F', 'M'], totals: {}, garden: [] };
assert.ok(settle(farm, day)); assert.deepEqual(farm.bag, { seeds: 3, packs: 2 }); assert.ok(!settle(farm, day), '结算过一次就不再变');
assert.deepEqual(speciesFor(farm, day), ['daisy', 'sunflower'], '一开始解锁雏菊和向日葵');
assert.equal(plant(structuredClone(farm), { species: 'rose', title: '' }, 'F', day), null, '没解锁的不能用种子种');
farm = plant(farm, { species: 'daisy', title: '' }, 'F', day); assert.equal(farm.bag.seeds, 2); assert.equal(farm.garden[0].title, '雏菊', '不写话就用花的名字');
const sown = gardenPlants(farm, day)[0]; assert.equal(sown.stage, 'mound'); assert.equal(sown.slot, 'g1:0');
farm = water(farm, sown.id, 'F', day); farm = water(farm, sown.id, 'M', day);
assert.equal(farm.garden[0].cared, 1, '同一天两个人都浇，只算一个被照顾的日子'); assert.deepEqual(farm.totals, { F: 1, M: 1, together: 1 }); assert.equal(farm.garden[0].together, 1);
const later = new Date(2026, 5, 16); assert.equal(gardenPlants(farm, later)[0].stage, 'bloom', '雏菊 6 天开（被照顾过一天）');
assert.equal(cut(structuredClone(farm), sown.id, 'F', 'M', '', day), null, '没开的花不能剪');
farm = cut(farm, sown.id, 'F', 'M', '给你', later); assert.equal(farm.bouquets[0].to, 'M'); assert.equal(gardenPlants(farm, later)[0].stage, 'bud', '剪完回到花苞');
assert.equal(gardenPlants(farm, new Date(2026, 5, 16 + rebloomDays('daisy')))[0].stage, 'bloom', '过一阵再开');
assert.equal(unseenFor(farm, 'M').length, 1); assert.equal(unseenFor(markSeen(structuredClone(farm), 'M'), 'M').length, 0);
// 种子包：大约 7 成是没种出过的；开花之前看不出是什么；开花后解锁。
const fresh = rollPack(farm, day, () => .1), known = rollPack(farm, day, () => .9);
assert.ok(!unlockedOf(farm, day).has(fresh), '抽到 7 成那边：新品种'); assert.ok(unlockedOf(farm, day).has(known), '抽到 3 成那边：已有的');
assert.ok(available(byId(fresh), { today: day }), '种子包只出现在能种的品种');
let packed = openPack(structuredClone(farm), 'M', day, () => .1); assert.equal(packed.bag.packs, 1);
const mystery = gardenPlants(packed, day).find(p => p.pack); assert.ok(mystery.hidden, '开花前是「？？？」');
const bloomed = gardenPlants(packed, new Date(2026, 5, 10 + byId(mystery.species).days)).find(p => p.pack); assert.ok(!bloomed.hidden && bloomed.stage === 'bloom', '开花那天揭晓');
assert.ok(unlockedOf(packed, new Date(2026, 5, 10 + byId(mystery.species).days)).has(mystery.species), '开过花就解锁');
// 打理：换坑、挪进屋里、种回花园、铲掉。
let tended = structuredClone(farm); const pid = tended.garden[0].id;
tended = move(tended, pid, 'g1:5', day); assert.equal(tended.garden[0].slot, 'g1:5'); assert.equal(move(structuredClone(tended), pid, 'g9:0', day), null);
tended = pot(tended, pid); assert.equal(tended.garden.length, 0); assert.equal(pottedPlants(tended, day).length, 1);
tended = unpot(tended, pid, day); assert.equal(tended.garden.length, 1); assert.equal(dig(tended, pid).garden.length, 0);
// 每天上线的小鸟：每人每天一个种子包。
let daily = structuredClone(farm); const packsBefore = daily.bag.packs;
assert.ok(dailyDue(daily, 'F', day)); daily = claimDaily(daily, 'F', day); assert.equal(daily.bag.packs, packsBefore + 1); assert.equal(claimDaily(structuredClone(daily), 'F', day), null); assert.ok(dailyDue(daily, 'M', day));
// 访客：小鸟带种子包，别的有时带种子；一天一次。
const guest = visitorOf(farm, day); assert.equal(guest.kind, 'bird', '1 级只有小鸟'); assert.equal(guest.giftKind, 'pack');
const gifted = claimGift(structuredClone(farm), 'M', day); assert.equal(gifted.bag.packs, farm.bag.packs + 1); assert.equal(claimGift(gifted, 'F', day), null, '一天一次，先收先得');
// 花自己结的籽：开了 3 天以上的花有时掉一颗。
const old = { ...structuredClone(farm), garden: [{ id: 'seedy', date: '2026-01-01', title: '老花', species: 'daisy', slot: 'g1:0' }] };
const dropDay = Array.from({ length: 60 }, (_, i) => new Date(2026, 3, 1 + i)).find(d => dropsOf(old, d).length);
const drop = dropsOf(old, dropDay)[0]; const dropped = claimDrop(structuredClone(old), drop.key, 'F', dropDay);
assert.equal(dropped.bag.seeds, old.bag.seeds + 1); assert.equal(dropsOf(dropped, dropDay).length, 0, '捡过就没了');
// 图鉴和集齐奖励。
const cat0 = catalogOf(farm, later); assert.equal(cat0.kinds, 31); assert.equal(cat0.total, FLORA.reduce((n, f) => n + f.colors.length + 1, 0)); assert.ok(cat0.seen >= 1);
const allDaisies = { ...structuredClone(farm), bouquets: [...byId('daisy').colors, byId('daisy').rare].map(color => ({ species: 'daisy', color })) };
assert.ok(rewardsOf(allDaisies, later).golden.has('daisy'), '集齐一种花的所有颜色：金色木牌');
const spring = { ...structuredClone(farm), bouquets: FLORA.filter(f => f.limit?.label === '春').map(f => ({ species: f.id, color: f.colors[0] })) };
assert.deepEqual(rewardsOf(spring, later).decor, ['arch'], '春季限定都解锁了：花拱门');
const diary = journalOf(farm, later); assert.deepEqual(diary.watered, { F: 1, M: 1 }); assert.equal(diary.together, 1);
assert.deepEqual(milestonesOf(99), []); assert.deepEqual(milestonesOf(520), ['birdhouse', 'swing', 'lights']);
const pool = { photos: [{ id: 'a' }], letters: [{ from: 'F', date: '', paragraphs: ['一', '二'] }], days: { timeline: [{ title: 't' }] } };
assert.deepEqual(recall(pool, 'x', day), recall(pool, 'x', day), '同一株同一天带出同一段回忆'); assert.equal(recall({}, 'x', day), null);
// 浇水记在两个人共用的状态里：每人每株每天一次；两个人都浇了算一次「一起」；只留 90 天明细。
let shared = { water: { '2025-01-01': { Fred: ['old'] } } };
shared = water(shared, 'rose', 'Fred', day); shared = water(shared, 'rose', 'Fred', day); shared = water(shared, 'rose', 'M', day);
assert.deepEqual(wateredBy(shared, 'rose', day), ['Fred', 'M']); assert.deepEqual(shared.totals, { Fred: 1, M: 1, together: 1 }); assert.ok(wateredToday(shared, day).has('rose'));
assert.ok(!shared.water['2025-01-01'], '90 天以前的明细会被清掉');
// 改回忆：按 id 改、按 id 删；新条目自动有 id；补 id 不重复；各列的排序。
{
  const state = { places: [{ title: '旧的', date: '2025-01-01' }], days: { timeline: [] } };
  assert.equal(stampIds(state), 1); assert.equal(stampIds(state), 0, '补过的不再补');
  upsert(state, 'places', { title: '大理', date: '2026-08-01', note: 'a' }, 'Fred');
  const added = state.places.find(p => p.title === '大理'); assert.ok(added.id && added.by === 'Fred' && state.places[0] === added, '有日期的新的在前');
  upsert(state, 'places', { ...added, note: 'b' }, 'M'); assert.equal(state.places.length, 2); assert.equal(state.places[0].note, 'b'); assert.equal(state.places[0].by, 'M');
  remove(state, 'places', added.id); assert.deepEqual(state.places.map(p => p.title), ['旧的']);
  upsert(state, 'timeline', { title: '后', date: '2026-01-02' }, 'F'); upsert(state, 'timeline', { title: '前', date: '2025-01-02' }, 'F'); assert.deepEqual(listOf(state, 'timeline').map(t => t.title), ['前', '后'], '时间线旧的在前');
  assert.deepEqual(toParagraphs('第一段\n接着写\n\n\n第二段\n'), ['第一段接着写', '第二段']);
}
// 线上接口：带对凭证才能读写；版本号不对时拒绝并交回最新的那份。（用本地的假存储跑一遍真正的 dist/api/cabin.js）
{
  const store = new Map(), realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { const [command, ...args] = JSON.parse(init.body); const h = store.get(command === 'EVAL' ? args[2] : args[0]) ?? {}; let result;
    if (command === 'HMGET') result = args.slice(1).map(f => h[f] ?? null); else if (command === 'EVAL') { const v = Number(h.v ?? 0); if (v !== Number(args[3])) result = [v, h.d ?? '']; else { store.set(args[2], { v: v + 1, d: args[4] }); result = [v + 1]; } } else if (command === 'SET') { store.set(args[0], args[1]); result = 'OK'; } else if (command === 'GET') result = store.get(args[0]) ?? null; else result = 1;
    return new Response(JSON.stringify({ result })); };
  process.env.KV_REST_API_URL = 'https://fake.local'; process.env.KV_REST_API_TOKEN = 'x';
  // 测试不知道真正的暗号：用一个测试暗号派生凭证，再通过 CABIN_TEST_LOCK 告诉接口它的指纹。
  const vaultModule = await import('../dist/room/vault.js'), token = await vaultModule.writeToken(await deriveKey('test phrase', 'AAAAAAAAAAAAAAAAAAAAAA==', 1000));
  process.env.CABIN_TEST_LOCK = await vaultModule.sha256(token);
  const api = await import('../dist/api/cabin.js');
  const call = async (method, body, auth = token, query = '') => { const r = await api[method](new Request(`http://x/api/cabin${query}`, { method, headers: { authorization: `Bearer ${auth}` }, body: body && JSON.stringify(body) })); return [r.status, await r.json()]; };
  assert.equal((await call('GET', undefined, 'wrong'))[0], 401, '没有凭证不能读');
  assert.deepEqual(await call('GET'), [200, { version: 0, data: null }]);
  assert.deepEqual(await call('PUT', { version: 0, data: 'a' }), [200, { version: 1 }]);
  assert.deepEqual(await call('PUT', { version: 0, data: 'b' }), [409, { version: 1, data: 'a' }], '版本过期时拒绝并交回最新的');
  assert.deepEqual(await call('PUT', { data: 'p' }, token, '?photo=abc123'), [200, { ok: true }]); assert.deepEqual(await call('GET', undefined, token, '?photo=abc123'), [200, { data: 'p' }]);
  globalThis.fetch = realFetch; delete process.env.CABIN_TEST_LOCK;
}
const box = readFileSync('dist/room/memories/sealed.js', 'utf8');
assert.ok(/"salt":"[^"]+","iterations":600000,"lock":"[0-9a-f]{64}","iv":"[^"]+","data":"[^"]+"/.test(box), 'memories/sealed.js 应该只有密文');
assert.ok(readFileSync('.gitignore', 'utf8').split('\n').includes('/memories/'), '根目录的 memories/ 必须被 git 忽略（dist/room/memories/ 里的密文要进仓库）');
if (existsSync('memories/暗号.txt')) { const phrase = readFileSync('memories/暗号.txt', 'utf8').split('\n').map(l => l.trim()).find(l => l && !l.startsWith('#')); for (const file of sources) assert.ok(!readFileSync(file, 'utf8').includes(phrase), `${file}: 暗号不能出现在 dist/ 里`); }
console.log(`PASS: room config (${objects.length} objects), sealed memories round trip, garden rules, catalog, visitors, journal, shared watering, edits, online API, vendored three@0.170.0, no external sources`);
