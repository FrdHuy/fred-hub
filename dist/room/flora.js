// 花的品种表（不依赖 Three.js；growth.js 用它算规则，flowers.js 用它画造型，check-room 直接测）。
//
//   family  造型（flowers.js 里的同名函数）
//   colors  普通颜色；rare 稀有色（会发光、带闪光粒子）
//   days    不浇水时多少天开花（参考现实里的快慢，按比例缩短；天天有人浇大约快三分之一）
//   limit   什么时候才能种（种子包里也只在这时候出）：
//             season 季节（按月份）· festival 节日前后 · anniversary 你们的纪念日那一周 · night 晚上 8 点到早上 5 点
//   words   花语（解锁后写在图鉴里）
//
// 前 9 种的 id、颜色顺序不要改：线上已经种着的花靠它们决定颜色。
export const FLORA = [
  // ── 常驻 ──
  { id: 'daisy', name: '雏菊', family: 'daisy', colors: ['#fffaf0'], rare: '#f6b6cd', days: 6, words: '藏在心底的爱' },
  { id: 'tulip', name: '郁金香', family: 'tulip', colors: ['#e5484d', '#f2a3bd', '#f6c945', '#fdf6ec', '#b98bd9'], rare: '#2f2a5e', days: 10, words: '爱的表白' },
  { id: 'sunflower', name: '向日葵', family: 'sunflower', colors: ['#f6c12e'], rare: '#c8462e', days: 14, words: '沉默的爱，只看着你' },
  { id: 'rose', name: '玫瑰', family: 'rose', colors: ['#d1343f', '#e6657a', '#f1b2c0'], rare: '#4f8fd8', days: 18, words: '热烈的爱' },
  { id: 'lavender', name: '薰衣草', family: 'lavender', colors: ['#b49be0'], rare: '#fdf6ec', days: 16, words: '等待爱情' },
  { id: 'hydrangea', name: '绣球', family: 'hydrangea', colors: ['#8fb2e6', '#e6a3c4', '#b7a4e6'], rare: '#f4f1e6', days: 21, words: '希望与团聚' },
  { id: 'primrose', name: '樱草', family: 'primrose', colors: ['#f6d74a', '#f2a3bd'], rare: '#7a4fc4', days: 8, words: '青春的喜悦', limit: { kind: 'season', months: [3, 4, 5], label: '春' } },
  { id: 'cosmos', name: '波斯菊', family: 'cosmos', colors: ['#f08fb4', '#fdf6ec', '#c2416b'], rare: '#e8a33a', days: 9, words: '少女的纯情', limit: { kind: 'season', months: [9, 10, 11], label: '秋' } },
  { id: 'hellebore', name: '圣诞玫瑰', family: 'hellebore', colors: ['#f4f1e6', '#d9a3b6'], rare: '#4a6b3c', days: 18, words: '安慰我的不安', limit: { kind: 'season', months: [12, 1, 2], label: '冬' } },
  { id: 'dandelion', name: '蒲公英', family: 'dandelion', colors: ['#f6d33c'], rare: '#f3f1ff', days: 5, words: '无法停留的爱' },
  { id: 'gypsophila', name: '满天星', family: 'gypsophila', colors: ['#fbf8f0', '#f6d6e2'], rare: '#a9c8f0', days: 7, words: '甘愿做配角的爱' },
  { id: 'cornflower', name: '矢车菊', family: 'cornflower', colors: ['#4f78d8', '#c4a8e8'], rare: '#2c2c3a', days: 8, words: '遇见幸福' },
  { id: 'poppy', name: '虞美人', family: 'poppy', colors: ['#e2453c', '#f19a6c', '#f4e9e0'], rare: '#5b2a6e', days: 8, words: '安慰与思念' },
  { id: 'hyacinth', name: '风信子', family: 'hyacinth', colors: ['#7f8ee0', '#f0a6c6', '#fdf6ec'], rare: '#3b2f6b', days: 10, words: '重生的爱' },
  { id: 'carnation', name: '康乃馨', family: 'carnation', colors: ['#e9718c', '#f4c3cf', '#e94a4a'], rare: '#7fc4a0', days: 12, words: '温馨与感谢' },
  { id: 'lily', name: '百合', family: 'lily', colors: ['#fdf8ef', '#f6b38a', '#f2a3bd'], rare: '#d64a6b', days: 16, words: '百年好合' },
  // ── 春 ──
  { id: 'lilyvalley', name: '铃兰', family: 'bells', colors: ['#fdfcf6'], rare: '#f2b6d0', days: 12, words: '幸福归来', limit: { kind: 'season', months: [3, 4, 5], label: '春' } },
  { id: 'peony', name: '牡丹', family: 'peony', colors: ['#e86f94', '#f6c7d6', '#c8324c'], rare: '#f2e6a0', days: 24, words: '富贵与圆满', limit: { kind: 'season', months: [3, 4, 5], label: '春' } },
  // ── 夏 ──
  { id: 'morningglory', name: '牵牛花', family: 'trumpet', colors: ['#5d7be0', '#c86fd6', '#f08fb4'], rare: '#f4f1e6', days: 6, words: '爱情永固', limit: { kind: 'season', months: [6, 7, 8], label: '夏' } },
  { id: 'jasmine', name: '茉莉', family: 'jasmine', colors: ['#fefcf4'], rare: '#f6d9a8', days: 12, words: '你是我的', limit: { kind: 'season', months: [6, 7, 8], label: '夏' } },
  { id: 'lotus', name: '碗莲', family: 'lotus', colors: ['#f4a3bf', '#fbf3f0'], rare: '#f6d36a', days: 15, words: '清白与坚贞', limit: { kind: 'season', months: [6, 7, 8], label: '夏' } },
  // ── 秋 ──
  { id: 'chrysanthemum', name: '菊花', family: 'chrysanthemum', colors: ['#f2c13c', '#fdf6ec', '#e98a3a'], rare: '#7cc0a0', days: 14, words: '高洁与长久', limit: { kind: 'season', months: [9, 10, 11], label: '秋' } },
  { id: 'spiderlily', name: '彼岸花', family: 'spider', colors: ['#d7322f', '#fbf3ec'], rare: '#f2c94a', days: 10, words: '相互思念', limit: { kind: 'season', months: [9, 10, 11], label: '秋' } },
  // ── 冬 ──
  { id: 'narcissus', name: '水仙', family: 'trumpet', colors: ['#fdf6dc', '#f6d35a'], rare: '#f0b6c8', days: 12, words: '思念与期盼', limit: { kind: 'season', months: [12, 1, 2], label: '冬' } },
  { id: 'camellia', name: '山茶', family: 'peony', colors: ['#d23a4a', '#f4c3cf', '#fdf8f0'], rare: '#e9b74a', days: 20, words: '理想的爱', limit: { kind: 'season', months: [12, 1, 2], label: '冬' } },
  { id: 'plum', name: '梅花', family: 'plum', colors: ['#e86f94', '#fdf6ec'], rare: '#7fb3e0', days: 25, words: '坚强与忠贞', limit: { kind: 'season', months: [12, 1, 2], label: '冬' } },
  // ── 节日 ──
  { id: 'heartrose', name: '爱心玫瑰', family: 'heart', colors: ['#e23e5a', '#f39ab0'], rare: '#f6e3a0', days: 7, words: '我的心只属于你', limit: { kind: 'festival', festival: 'valentine', label: '情人节' } },
  { id: 'orchid', name: '蝴蝶兰', family: 'orchid', colors: ['#d97bd0', '#fbf6fb'], rare: '#f2c94a', days: 21, words: '幸福向你飞来', limit: { kind: 'festival', festival: 'spring', label: '春节' } },
  { id: 'poinsettia', name: '一品红', family: 'poinsettia', colors: ['#d32f3a'], rare: '#fdf6ec', days: 14, words: '祝福与温暖', limit: { kind: 'festival', festival: 'christmas', label: '圣诞' } },
  // ── 你们的纪念日 / 夜晚 ──
  { id: 'concord', name: '同心花', family: 'concord', colors: ['#f08fb4', '#f6c7d6'], rare: '#f6d36a', days: 10, words: '两颗心，一个方向', limit: { kind: 'anniversary', label: '纪念日' } },
  { id: 'epiphyllum', name: '昙花', family: 'epiphyllum', colors: ['#fdfcf6'], rare: '#cfe6ff', days: 18, words: '刹那的美丽，一瞬永恒', limit: { kind: 'night', label: '夜晚' } },
];
export const SPECIES = Object.fromEntries(FLORA.map(f => [f.id, f.name]));
export const floraOf = id => FLORA.find(f => f.id === id) ?? FLORA[0];
export const CLASSIC = ['daisy', 'tulip', 'sunflower', 'rose', 'lavender', 'hydrangea'];   // 纪念花只从这六种里挑
export const STARTERS = ['daisy', 'sunflower'];                                           // 一开始就解锁的两种（普通种子有得种）

// 春节（正月初一）：每年不同，查表；前后 7 天能种蝴蝶兰。
const SPRING_FESTIVAL = ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23', '2032-02-11', '2033-01-31', '2034-02-19', '2035-02-08'];
const DAY = 864e5, utc = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
const near = (today, month, day, before, after) => { for (const year of [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]) { const gap = (utc(today) - Date.UTC(year, month - 1, day)) / DAY; if (gap >= -before && gap <= after) return true; } return false; };
const FESTIVALS = {
  valentine: today => near(today, 2, 14, 4, 4),
  christmas: today => near(today, 12, 25, 7, 3),
  spring: today => SPRING_FESTIVAL.some(date => { const [y, m, d] = date.split('-').map(Number); const gap = (utc(today) - Date.UTC(y, m - 1, d)) / DAY; return gap >= -7 && gap <= 7; }),
};
// 现在能不能种这一种。since：你们在一起的那天（纪念日那一周用）；now：现在的时刻（晚上用）。
export function available(flora, { today = new Date(), since = '' } = {}) {
  const limit = flora.limit;
  if (!limit) return true;
  if (limit.kind === 'season') return limit.months.includes(today.getMonth() + 1);
  if (limit.kind === 'festival') return FESTIVALS[limit.festival]?.(today) ?? false;
  if (limit.kind === 'anniversary') { if (!since) return false; const [, m, d] = since.split('-').map(Number); return near(today, m, d, 3, 3); }
  if (limit.kind === 'night') { const hour = today.getHours(); return hour >= 20 || hour < 5; }
  return false;
}
// 写给人看的「什么时候能种」。
export function whenText(flora) {
  const limit = flora.limit; if (!limit) return '';
  if (limit.kind === 'season') return `${limit.label}季限定`;
  if (limit.kind === 'festival') return `${limit.label}限定`;
  if (limit.kind === 'anniversary') return '纪念日那一周限定';
  return '只在晚上能种';
}
