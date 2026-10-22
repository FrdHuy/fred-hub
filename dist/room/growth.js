// 花园的规则（不依赖 Three.js，scripts/check-room.mjs 直接测这里）。品种表在 flora.js。
// 原则：不会死、不赶时间——植物只看天数往前长，不操作也照样开；照顾（浇水）让它长快一点、攒「心意」。
//
//   纪念花圃  纪念日时间线里的每件事自动是一株（那天种下），永远开着，不参与养成。
//   养成花圃  你们俩亲手种的花。花圃随花园等级一块块解锁。
//   种子包    拆开种下是一株随机的花，大约 7 成是还没种出过的品种；开花那天才知道是什么。来自小鸟和升级。
//   种子      直接种一种已经解锁的花（种出过就算解锁；雏菊和向日葵一开始就有）。来自攒心意、小动物、花自己结的籽。
//   心意      每人每天给每株浇一次水 +1；两个人同一天浇了同一株，再 +1。每攒 10 心意换一颗种子。
//   花园等级  经验 = 心意 + 每条回忆 3 + 每在一起 10 天 1；升到 n 级要 10·n·(n−1)。每升一级送一个种子包。
//   图鉴      每种花的每种颜色 + 一种稀有色（发光）。两个人同一天浇同一株满 3 次的花，有机会开出稀有色。
//   每天上线  一只小鸟衔着一个种子包飞来，两个人各一个。
import { dayCount } from './memory.js';
import { FLORA, SPECIES, CLASSIC, STARTERS, floraOf, available } from './flora.js';
export { SPECIES } from './flora.js';

// ── 花圃和坑 ─────────────────────────────────────────────────────────────────
export const STEP = .44;
export const BEDS = [
  { id: 'memorial', level: 0, x: [-1.55, .21], z: [5.5, 6.38] },          // 树旁边，小径左边：纪念花圃 4 × 2
  { id: 'g1', level: 1, x: [4.72, 6.48], z: [2.2, 3.96] },                // 屋子右前方：4 × 4
  { id: 'g2', level: 3, x: [2.85, 4.17], z: [5.42, 6.74] },               // 小径右边，靠栅栏：3 × 3
  { id: 'g3', level: 8, x: [-5.15, -3.83], z: [.35, 2.55] },              // 西墙外：3 × 5
];
export const BED_NAME = { g1: '屋子右前方的花圃', g2: '小径右边的花圃', g3: '西墙外的花圃' };
// 花圃（不管解没解锁）里不长野花、草丛、落叶。
export const inBed = (x, z, margin = .25) => BEDS.some(b => x > b.x[0] - margin && x < b.x[1] + margin && z > b.z[0] - margin && z < b.z[1] + margin);
export const holesOf = bed => { const out = []; for (let z = bed.z[0] + STEP / 2; z < bed.z[1]; z += STEP) for (let x = bed.x[0] + STEP / 2; x < bed.x[1]; x += STEP) out.push([+x.toFixed(3), +z.toFixed(3)]); return out; };
const bedOf = id => BEDS.find(b => b.id === id);
export const POTS = 6;                                       // 屋里窗台上最多摆几盆

// ── 生长 ─────────────────────────────────────────────────────────────────────
export const STAGES = ['mound', 'sprout', 'bud', 'bloom'];
export const STAGE_NAME = { mound: '刚种下', sprout: '发芽了', bud: '有花苞了', bloom: '开着花' };
// 纪念花：按真实的天数慢慢开（种下那天算第 1 天）。
export const stageOf = days => days <= 2 ? 'mound' : days <= 9 ? 'sprout' : days <= 29 ? 'bud' : 'bloom';
// 亲手种的花：成长天数 = 种下的天数 + 被照顾的日子 × ½；按这种花自己的开花天数（flora.js 的 days）分阶段。
export function grownStage(grown, days = 10) { const t = grown / days; return grown < 1.5 || t < .15 ? 'mound' : t < .45 ? 'sprout' : t < 1 ? 'bud' : 'bloom'; }
export const rebloomDays = species => Math.max(4, Math.round(floraOf(species).days * .6));   // 剪下一束之后，多久再开
export const yearsOf = days => Math.max(0, Math.floor((days - 1) / 365));

const hash = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
export function speciesOf(plant) {
  if (plant.species && SPECIES[plant.species]) return plant.species;
  for (const [key, name] of Object.entries(SPECIES)) if (plant.title.includes(name)) return key;
  return CLASSIC[hash(plant.date + plant.title) % CLASSIC.length];
}
// 花的颜色：同一株永远同一种颜色（花瓶里的那束也用它）。稀有色另算。
export const bloomColor = (species, id, rare = false) => { const flora = floraOf(species); return rare ? flora.rare : flora.colors[hash(id) % flora.colors.length]; };
// 稀有：两个人一起浇过 3 次以上的那些里，大约三株有一株。
export const isRare = p => (p.together ?? 0) >= 3 && hash(`${p.id} rare`) % 3 === 0;

// 纪念花圃：时间线里已经到了的日子；坑不够时最早的和最新的都留着，中间均匀让位。
export function memorialPlants(data, today = new Date()) {
  const holes = holesOf(bedOf('memorial'));
  const all = (data?.days?.timeline ?? []).filter(p => p.date && dayCount(p.date, today) >= 1).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  const kept = all.length <= holes.length ? all : Array.from({ length: holes.length }, (_, i) => all[Math.round(i * (all.length - 1) / (holes.length - 1))]);
  return kept.map((p, i) => { const days = dayCount(p.date, today), species = speciesOf(p), id = `memorial ${p.id ?? p.date + p.title}`; return { ...p, id, memorial: true, days, stage: stageOf(days), years: yearsOf(days), species, color: bloomColor(species, id), at: holes[i] }; });
}
// 养成花圃里的坑（已解锁的），按顺序。
export const gardenHoles = level => BEDS.filter(b => b.id !== 'memorial' && level >= b.level).flatMap(b => holesOf(b).map((at, i) => ({ slot: `${b.id}:${i}`, bed: b.id, index: i, at })));
// 一株亲手种的花现在的样子（花园里的、屋里花盆里的都用它）。
function grow(p, today) {
  const days = dayCount(p.date, today), species = speciesOf(p), flora = floraOf(species), id = p.id ?? `${p.date} ${p.title}`;
  const grown = days + (p.cared ?? 0) / 2, sinceCut = p.cut ? dayCount(p.cut, today) - 1 : Infinity, again = rebloomDays(species);
  const stage = sinceCut < again ? 'bud' : grownStage(grown, flora.days), rare = isRare({ ...p, id });
  return { ...p, id, days, grown, stage, years: yearsOf(days), species, rare, color: bloomColor(species, id, rare), rebloomIn: sinceCut < again ? again - sinceCut : 0, bloomIn: stage === 'bloom' ? 0 : Math.max(1, Math.ceil(flora.days - grown)), hidden: !!p.pack && stage !== 'bloom' && !p.cut, bloomedFor: Math.max(0, Math.floor(grown - flora.days)) };
}
// 养成花圃里的花：每株记着种在哪个坑（slot）；从文件导入、没有 slot 的，按顺序补进空坑。
export function gardenPlants(data, today = new Date()) {
  const holes = gardenHoles(levelOf(data, today)), taken = new Set(), out = [];
  const plants = (data?.garden ?? []).filter(p => p.date && dayCount(p.date, today) >= 1);
  for (const p of plants) if (p.slot && holes.some(h => h.slot === p.slot)) taken.add(p.slot);
  for (const p of plants) {
    let slot = p.slot && holes.some(h => h.slot === p.slot) ? p.slot : null;
    if (!slot) { slot = holes.find(h => !taken.has(h.slot))?.slot; if (!slot) continue; taken.add(slot); }
    out.push({ ...grow(p, today), slot, at: holes.find(h => h.slot === slot).at });
  }
  return out;
}
export const pottedPlants = (data, today = new Date()) => (data?.potted ?? []).map((p, i) => ({ ...grow(p, today), pot: i }));
export const freeHoles = (data, today = new Date()) => { const taken = new Set(gardenPlants(data, today).map(p => p.slot)); return gardenHoles(levelOf(data, today)).filter(h => !taken.has(h.slot)); };

// ── 心意、等级、解锁 ──────────────────────────────────────────────────────────
const MEMORY_LISTS = ['letters', 'places', 'watched', 'wishes', 'things', 'photos'];
export const heartOf = data => Object.values(data?.totals ?? {}).reduce((sum, n) => sum + n, 0);     // 每人浇的次数 + 一起浇的次数
export const memoryCount = data => MEMORY_LISTS.reduce((sum, key) => sum + (data?.[key]?.length ?? 0), 0) + (data?.days?.timeline?.length ?? 0);
export const xpOf = (data, today = new Date()) => heartOf(data) + memoryCount(data) * 3 + (data?.days?.since ? Math.floor(Math.max(0, dayCount(data.days.since, today)) / 10) : 0);
export const needFor = level => 10 * level * (level - 1);
export function levelOf(data, today = new Date()) { const xp = xpOf(data, today); let level = 1; while (needFor(level + 1) <= xp) level++; return level; }
// 每一级解锁的东西（花圃、装饰）；另外每升一级送一个种子包。
export const UNLOCKS = [
  [3, 'bed', 'g2', '一块新花圃'],
  [4, 'decor', 'birdbath', '鸟浴盆'],
  [6, 'decor', 'pond', '小池塘'],
  [7, 'decor', 'greenhouse', '温室'],
  [8, 'bed', 'g3', '西墙外的花圃'],
];
export const decorFor = level => UNLOCKS.filter(([at, kind]) => kind === 'decor' && level >= at).map(([, , key]) => key);
export const bedsFor = level => BEDS.filter(b => level >= b.level);
export const nextUnlock = level => UNLOCKS.find(([at]) => at > level) ?? null;
// 已经解锁的品种：一开始的两种 + 种出来开过花的（花园里、花盆里）+ 送出去过的。
export function unlockedOf(data, today = new Date()) {
  const got = new Set(STARTERS);
  for (const p of [...gardenPlants(data, today), ...pottedPlants(data, today)]) if (!p.hidden && (p.stage === 'bloom' || p.cut)) got.add(p.species);
  for (const b of data?.bouquets ?? []) got.add(b.species);
  return got;
}
const when = (data, today) => ({ today, since: data?.days?.since ?? '' });
// 普通种子能种的：已经解锁、并且现在这个时候能种（限定的花只在它的时候）。
export const speciesFor = (data, today = new Date()) => FLORA.filter(f => unlockedOf(data, today).has(f.id) && available(f, when(data, today))).map(f => f.id);

// ── 种子袋：种子和种子包 ─────────────────────────────────────────────────────
// 结算：第一次用新规则时把旧规则攒下的种子换过来；之后按等级送种子包、按心意送种子。有变化返回 true。
export function settle(state, today = new Date()) {
  const level = levelOf(state, today), heart = heartOf(state);
  if (!state.bag) {
    const old = 3 + (level - 1) + Math.floor(heart / 15) + (state.gifts ?? 0) - (state.garden?.length ?? 0);
    state.bag = { seeds: Math.max(0, old), packs: 2 }; state.rewarded = { level, heart }; return true;
  }
  const rewarded = state.rewarded ??= { level, heart }; let changed = false;
  if (level > rewarded.level) { state.bag.packs += level - rewarded.level; rewarded.level = level; changed = true; }
  const earned = Math.floor(heart / 10) - Math.floor(rewarded.heart / 10);
  if (earned > 0) { state.bag.seeds += earned; changed = true; }
  if (heart !== rewarded.heart) { rewarded.heart = heart; changed = true; }
  return changed;
}
export const bagOf = data => data?.bag ?? { seeds: 0, packs: 0 };
const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
function put(state, plant, today) {
  const hole = freeHoles(state, today)[0]; if (!hole) return null;
  (state.garden ??= []).push({ id: newId(), date: stamp(today), slot: hole.slot, at: Date.now(), ...plant });
  return state;
}
// 用一颗种子种一种已经解锁的花。没种子、没空坑、这种花现在不能种时返回 null（什么都不改）。
export function plant(state, { species, title }, who, today = new Date()) {
  if (bagOf(state).seeds < 1 || !speciesFor(state, today).includes(species)) return null;
  if (!put(state, { title: title || SPECIES[species], species, by: who }, today)) return null;
  state.bag.seeds -= 1; return state;
}
// 拆一个种子包：现在能种的品种里，大约 7 成从还没种出过的里挑。种下去之后要到开花才知道是什么。
export function rollPack(data, today = new Date(), random = Math.random) {
  const open = FLORA.filter(f => available(f, when(data, today))), got = unlockedOf(data, today);
  const fresh = open.filter(f => !got.has(f.id)), known = open.filter(f => got.has(f.id));
  const pool = fresh.length && (random() < .7 || !known.length) ? fresh : known;
  return pool[Math.floor(random() * pool.length)].id;
}
export function openPack(state, who, today = new Date(), random = Math.random) {
  if (bagOf(state).packs < 1) return null;
  const species = rollPack(state, today, random);
  if (!put(state, { title: '', species, pack: true, by: who }, today)) return null;
  state.bag.packs -= 1; return state;
}

// ── 打理：换坑、挪进屋里、种回花园、铲掉 ──────────────────────────────────────
export function move(state, id, slot, today = new Date()) {
  const p = (state.garden ?? []).find(x => x.id === id);
  if (!p || !freeHoles(state, today).some(h => h.slot === slot)) return null;
  p.slot = slot; return state;
}
export function pot(state, id) {
  const at = (state.garden ?? []).findIndex(x => x.id === id);
  if (at < 0 || (state.potted?.length ?? 0) >= POTS) return null;
  const [p] = state.garden.splice(at, 1); delete p.slot; (state.potted ??= []).push(p); return state;
}
export function unpot(state, id, today = new Date()) {
  const at = (state.potted ?? []).findIndex(x => x.id === id), hole = freeHoles(state, today)[0];
  if (at < 0 || !hole) return null;
  const [p] = state.potted.splice(at, 1); p.slot = hole.slot; (state.garden ??= []).push(p); return state;
}
export function dig(state, id) {
  for (const key of ['garden', 'potted']) { const at = (state[key] ?? []).findIndex(x => x.id === id); if (at >= 0) { state[key].splice(at, 1); return state; } }
  return null;
}

// 在一起的天数到了这些数，花园里自动多一样东西。
export const MILESTONES = [[100, 'birdhouse', '鸟屋'], [365, 'swing', '秋千'], [520, 'lights', '花圃上的一串灯'], [1000, 'well', '许愿井']];
export const milestonesOf = days => MILESTONES.filter(([at]) => days >= at).map(([, key]) => key);

// ── 浇水、送花 ───────────────────────────────────────────────────────────────
export const stamp = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const wateredBy = (data, id, today = new Date()) => Object.entries(data?.water?.[stamp(today)] ?? {}).filter(([, ids]) => ids.includes(id)).map(([name]) => name);
export const wateredToday = (data, today = new Date()) => new Set(Object.values(data?.water?.[stamp(today)] ?? {}).flat());
// 浇水：每人每株每天一次。当天第一次有人浇时「被照顾的日子」+1（长得快一点）；两个人都浇了记一次「一起」（稀有色看这个）。只留 90 天明细。
export function water(state, id, who, today = new Date()) {
  const day = stamp(today), log = state.water ??= {}, mine = (log[day] ??= {})[who] ??= [];
  if (mine.includes(id)) return state;
  const others = Object.entries(log[day]).filter(([name, ids]) => name !== who && ids.includes(id));
  mine.push(id);
  const totals = state.totals ??= {}; totals[who] = (totals[who] ?? 0) + 1; if (others.length) totals.together = (totals.together ?? 0) + 1;
  const grown = [...(state.garden ?? []), ...(state.potted ?? [])].find(p => p.id === id);
  if (grown && !others.length) grown.cared = (grown.cared ?? 0) + 1;
  if (grown && others.length) grown.together = (grown.together ?? 0) + 1;
  const cut = stamp(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 90)); for (const old of Object.keys(log)) if (old < cut) delete log[old];
  return state;
}
// 剪一束送给对方：只有开着的花能剪；剪完回到花苞，过一阵再开。花束放进屋里的花瓶，对方下次来会看到。
export function cut(state, id, who, to, note, today = new Date()) {
  const shown = [...gardenPlants(state, today), ...pottedPlants(state, today)].find(p => p.id === id), stored = [...(state.garden ?? []), ...(state.potted ?? [])].find(p => p.id === id);
  if (!shown || !stored || shown.stage !== 'bloom') return null;
  stored.cut = stamp(today);
  (state.bouquets ??= []).unshift({ id: `${id}-${stamp(today)}`, from: who, to, species: shown.species, color: shown.color, rare: shown.rare, flower: shown.title || SPECIES[shown.species], note, date: stamp(today), seen: false });
  return state;
}
export const unseenFor = (data, who) => (data?.bouquets ?? []).filter(b => b.to === who && !b.seen);
export function markSeen(state, who) { for (const b of state.bouquets ?? []) if (b.to === who) b.seen = true; return state; }

// ── 图鉴 ─────────────────────────────────────────────────────────────────────
// 每个品种：解锁了没有、什么时候能种、花语、每种颜色见过没有（开过花、剪过、送出去过的颜色算见过）。
export function catalogOf(data, today = new Date()) {
  const seen = new Set(), got = unlockedOf(data, today);
  for (const p of [...gardenPlants(data, today), ...pottedPlants(data, today)]) if (!p.hidden && (p.stage === 'bloom' || p.cut)) seen.add(`${p.species} ${p.color}`);
  for (const b of data?.bouquets ?? []) seen.add(`${b.species} ${b.color}`);
  const entries = FLORA.map(f => ({ ...f, unlocked: got.has(f.id), now: available(f, when(data, today)), colors: [...f.colors.map(color => ({ color, rare: false })), { color: f.rare, rare: true }].map(c => ({ ...c, seen: seen.has(`${f.id} ${c.color}`) })) }));
  const all = entries.flatMap(e => e.colors);
  return { entries, seen: all.filter(c => c.seen).length, total: all.length, unlocked: entries.filter(e => e.unlocked).length, kinds: entries.length };
}
// 集齐的奖励：一种花的所有颜色（含稀有）→ 它的木牌变成金色；一个季节的限定花都解锁了 → 花园里多一样装饰。
export const SETS = [['春', 'arch', '花拱门'], ['夏', 'windmill', '小风车'], ['秋', 'lanterns', '一串南瓜灯'], ['冬', 'snowglobe', '雪景球']];
export function rewardsOf(data, today = new Date()) {
  const catalog = catalogOf(data, today), golden = new Set(catalog.entries.filter(e => e.colors.every(c => c.seen)).map(e => e.id));
  const decor = SETS.filter(([season]) => { const set = catalog.entries.filter(e => e.limit?.kind === 'season' && e.limit.label === season); return set.length && set.every(e => e.unlocked); }).map(([, key]) => key);
  return { golden, decor };
}

// ── 小动物、每天上线的小鸟、花自己结的籽 ───────────────────────────────────────
// 每天来一位访客（两个人看到同一位）。小鸟带来种子包，别的小动物有时带一颗种子。
export const ANIMALS = [[1, 'bird', '小鸟'], [3, 'hedgehog', '刺猬'], [5, 'rabbit', '兔子'], [7, 'cat', '猫']];
const SPOTS = [[3.0, 4.0], [1.95, 4.45], [-.55, 4.6], [5.55, 1.45], [2.45, 6.35], [-3.2, 3.85], [6.3, 5.6]];
export function visitorOf(data, today = new Date()) {
  const day = stamp(today), kinds = ANIMALS.filter(([at]) => levelOf(data, today) >= at), [, kind, name] = kinds[hash(`${day} who`) % kinds.length];
  return { kind, name, day, at: SPOTS[hash(`${day} where`) % SPOTS.length], gift: kind === 'bird' || hash(`${day} gift`) % 2 === 0, giftKind: kind === 'bird' ? 'pack' : 'seed', claimedBy: data?.giftDays?.[day] ?? '' };
}
export function claimGift(state, who, today = new Date()) {
  const visitor = visitorOf(state, today);
  if (!visitor.gift || visitor.claimedBy) return null;
  (state.giftDays ??= {})[visitor.day] = who; state.gifts = (state.gifts ?? 0) + 1;
  settle(state, today); if (visitor.giftKind === 'pack') state.bag.packs += 1; else state.bag.seeds += 1;
  return state;
}
// 每天上线：一只小鸟衔着一个种子包飞来，每人每天一个。
export const dailyDue = (data, who, today = new Date()) => !!who && data?.daily?.[who] !== stamp(today);
export function claimDaily(state, who, today = new Date()) {
  if (!dailyDue(state, who, today)) return null;
  (state.daily ??= {})[who] = stamp(today); settle(state, today); state.bag.packs += 1;
  return state;
}
// 花自己结的籽：开了 3 天以上的花，每天大约十二分之一的机会在脚边掉一颗；谁先捡算谁的。
export function dropsOf(data, today = new Date()) {
  const day = stamp(today);
  return gardenPlants(data, today).filter(p => p.stage === 'bloom' && p.bloomedFor >= 3 && hash(`${day} ${p.id} seed`) % 12 === 0).map(p => ({ key: `${day} ${p.id}`, plant: p, at: p.at, taken: data?.drops?.[`${day} ${p.id}`] ?? '' })).filter(d => !d.taken);
}
export function claimDrop(state, key, who, today = new Date()) {
  if (!dropsOf(state, today).some(d => d.key === key)) return null;
  (state.drops ??= {})[key] = who; settle(state, today); state.bag.seeds += 1;
  for (const old of Object.keys(state.drops)) if (old < stamp(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30))) delete state.drops[old];
  return state;
}

// ── 花园木牌、手账、花开提醒 ──────────────────────────────────────────────────
export function progressOf(data, today = new Date()) {
  const level = levelOf(data, today), xp = xpOf(data, today);
  return { level, xp, from: needFor(level), to: needFor(level + 1), heart: heartOf(data), bag: bagOf(data), next: nextUnlock(level), free: freeHoles(data, today).length };
}
export function journalOf(data, today = new Date()) {
  const lastSeen = {};
  for (const [day, byName] of Object.entries(data?.water ?? {})) for (const [name, ids] of Object.entries(byName)) if (ids.length && (!lastSeen[name] || day > lastSeen[name])) lastSeen[name] = day;
  const totals = data?.totals ?? {};
  return {
    days: data?.days?.since ? dayCount(data.days.since, today) : 0, level: levelOf(data, today),
    watered: Object.fromEntries((data?.people ?? []).map(name => [name, totals[name] ?? 0])), together: totals.together ?? 0,
    planted: (data?.garden?.length ?? 0) + (data?.potted?.length ?? 0), given: data?.bouquets?.length ?? 0, gifts: data?.gifts ?? 0,
    catalog: catalogOf(data, today), lastSeen,
  };
}
// 已经开着的花（花开提醒用：和这台设备上次看到的比，新开的就提一句）。
export const bloomingOf = (data, today = new Date()) => [...gardenPlants(data, today), ...pottedPlants(data, today)].filter(p => p.stage === 'bloom');

// 浇水带出的那段回忆：从照片、信里的一段、时间线、去过的地方……里挑一条。同一株同一天挑到的是同一条。
export function recall(data, id, today = new Date()) {
  const pool = [
    ...(data.photos ?? []).map(photo => ({ kind: 'photo', photo })),
    ...(data.letters ?? []).flatMap(letter => letter.paragraphs.map(text => ({ kind: 'letter', text, from: letter.from, date: letter.date }))),
    ...(data.days?.timeline ?? []).map(item => ({ kind: 'line', ...item })),
    ...['places', 'watched', 'wishes', 'things'].flatMap(key => (data[key] ?? []).map(item => ({ kind: 'line', ...item }))),
  ];
  return pool.length ? pool[hash(`${stamp(today)} ${id}`) % pool.length] : null;
}
