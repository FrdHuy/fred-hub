// 花圃和里面的植物（规则在 growth.js，这里只管把它们造出来）。
//   · 纪念花圃（时间线里的日子）+ 养成花圃（亲手种的，随花园等级一块块翻土），每株旁边一块小木牌
//   · 植物长成什么样只看天数（养成花圃里的花被浇过水会快一点）；冬天盖着雪休眠（不会死），开春照旧
//   · 花园等级解锁的装饰（鸟浴盆、小池塘、温室）；花圃旁的木牌点开是花园的样子
//   · 那棵大树是你们的树：从在一起那天算，每满一年长大一圈
//   · 在一起满 100 / 365 / 520 / 1000 天，花园里自动多一样东西
//   · 今天浇过水的植物头顶有几点微光
import * as THREE from './three.js';
import { mat, glow, box, cyl, ball, rod, group, contact, own, tilt, paint, picture } from './kit.js';
import { BLOOM } from './flowers.js';
import { floraOf } from './flora.js';
import { GRASS } from './scene.js';
import { BEDS, memorialPlants, gardenPlants, pottedPlants, milestonesOf, wateredToday, levelOf, bedsFor, decorFor, visitorOf, dailyDue, dropsOf, rewardsOf } from './growth.js';
import { animalModel, idle } from './animals.js';
import { dayCount } from './memory.js';

const TOP = GRASS + .045, green = () => mat('#5f9a48'), leafy = () => mat('#7fb857');

// 每个品种开花时的样子：返回一朵花（原点在茎的底部）。
// 开花的样子在 flowers.js（每个品种一种造型）。
// 小木牌：集齐了这种花所有颜色（含稀有色）的，木牌是金色的。
const stake = gold => group(box(.014, .17, .03, mat('#a8794f'), .15, 0, .13), box(.1, .065, .012, gold ? mat('#e9c25a', { roughness: .35, metalness: .4 }) : mat('#f6efe2'), .15, .13, .145));
export function plantModel(plant, dormant, gold = false) {
  const p = group(stake(gold && !plant.hidden));
  if (dormant) { const snow = ball(.11, mat('#f4f7fa', { roughness: .9 }), 0, .02, 0, 0); snow.scale.y = .5; p.add(snow); return p; }            // 冬天：雪下面睡着
  if (plant.stage === 'mound') { const soil = ball(.09, mat('#5d3d28', { roughness: 1 }), 0, .01, 0, 0); soil.scale.y = .45; p.add(soil); }
  else if (plant.stage === 'sprout') p.add(cyl(.009, .012, .09, green(), 0, 0, 0, 4), tilt(ball(.035, leafy(), .03, .1, 0, 0), 0, 0, .7), tilt(ball(.035, leafy(), -.03, .1, 0, 0), 0, 0, -.7));
  else if (plant.stage === 'bud') p.add(cyl(.011, .014, .2, green(), 0, 0, 0, 5), tilt(ball(.045, leafy(), .04, .09, 0, 0), 0, 0, .9), tilt(ball(.045, leafy(), -.04, .12, 0, 0), 0, 0, -.9), cyl(.012, .03, .06, mat('#9fcf6a'), 0, .2, 0, 5));
  else {
    // 开花：满一年多开一朵、整丛大一圈（按最多 4 年算）。
    const years = Math.min(plant.years, 4), clump = group();
    for (let i = 0; i <= years; i++) { const flower = BLOOM[floraOf(plant.species).family](plant.color), a = i * 2.4; flower.position.set(i ? Math.cos(a) * .1 : 0, 0, i ? Math.sin(a) * .1 : 0); flower.scale.setScalar(1 - i * .08); flower.rotation.y = a; clump.add(flower); }
    clump.scale.setScalar(1 + years * .13); p.add(clump);
  }
  return p;
}
// 屋里窗台上的花盆（挪进屋里的花）：西墙窗台，从窗边往里排。
const POT_AT = [.32, .64, .96, 1.28, 1.6, 1.9].map(z => [-2.86, .885, z]);
const potModel = () => group(cyl(.06, .045, .08, mat('#c9764f')), cyl(.055, .055, .01, mat('#5d3d28'), 0, .072, 0, 8));
// 花自己结的籽：一个小布袋，掉在那株花的脚边。
const pouch = () => { const bag = ball(.05, mat('#c9a06a', { roughness: 1 }), 0, .045, 0, 0); bag.scale.set(1, .9, 1); return group(contact(.18, .18, .3, 0, 0, .006), bag, cyl(.012, .02, .035, mat('#c9a06a', { roughness: 1 }), 0, .08, 0, 5), cyl(.016, .016, .006, mat('#b34934'), 0, .088, 0, 6)); };
// 里程碑：按在一起的天数自动出现的东西。
const EXTRA = {
  // 集齐一季限定花的奖励。
  arch: () => { const g = group(), wood = mat('#f4ede0'); for (const x of [-.5, .5]) g.add(cyl(.03, .035, 1.3, wood, x, 0, 0, 5)); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; g.add(ball(.07, mat(i % 3 ? '#7fb857' : ['#f2a3bd', '#f6d74a', '#fdf6ec'][i % 3 === 0 ? (i / 3) % 3 : 0]), Math.cos(a) * .5, 1.3 + Math.sin(a) * .35, 0, 0)); } g.position.set(1.55, GRASS, 6.75); return g; },
  windmill: () => { const blades = group(...[0, 1, 2, 3].map(i => tilt(box(.04, .26, .01, mat(['#e5484d', '#f6c945', '#5d7be0', '#fdf6ec'][i]), 0, .13, 0), 0, 0, i * Math.PI / 2))); blades.position.set(0, .9, .04); blades.name = 'blades'; const g = group(cyl(.015, .02, .9, mat('#f4ede0'), 0, 0, 0, 5), blades, contact(.4, .4, .28, 0, 0, .01)); g.position.set(6.55, GRASS, 1.9); return g; },
  lanterns: () => { const g = group(); for (let i = 0; i < 3; i++) { const lamp = group(ball(.1, glow('#f08a3a', 1.6, '#e07a2a'), 0, .08, 0, 1), cyl(.012, .02, .04, mat('#4f7a3c'), 0, .17, 0, 4)); lamp.children[0].scale.y = .78; lamp.position.set(i * .26, 0, (i % 2) * .12); g.add(lamp); } g.position.set(-3.35, GRASS, 2.95); return g; },
  snowglobe: () => { const glass = new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 12), new THREE.MeshStandardMaterial({ color: '#e8f2ff', transparent: true, opacity: .35, roughness: .05, depthWrite: false })); glass.position.y = .24; const g = group(cyl(.14, .16, .1, mat('#8a5a3c'), 0, 0, 0, 10), glass, cyl(.0, .06, .12, mat('#3f7a52'), 0, .12, 0, 6), ball(.03, mat('#f4f7fa'), .06, .14, .02, 0)); g.position.set(-.72, .32, 3.75); return g; },
  birdhouse: () => { const g = group(cyl(.03, .04, 1.25, mat('#8a5a3c'), 0, 0, 0, 5), box(.24, .2, .2, mat('#f6efe2'), 0, 1.25, 0), tilt(box(.2, .02, .26, mat('#c4472a'), -.07, 1.47, 0), 0, 0, .6), tilt(box(.2, .02, .26, mat('#c4472a'), .07, 1.47, 0), 0, 0, -.6), rod(.035, .012, mat('#3a3d38'), 0, 1.36, .101, 'z', 8), contact(.5, .5, .3, 0, 0, .01)); g.position.set(-1.95, GRASS, 6.5); return g; },
  swing: () => { const g = group(rod(.008, 1.5, mat('#e9d9b0'), -.2, 1.15, 0, 'y', 4), rod(.008, 1.5, mat('#e9d9b0'), .2, 1.15, 0, 'y', 4), box(.5, .035, .2, mat('#b98a5e'), 0, .38, 0)); g.position.set(-1.6, GRASS, 5.05); g.rotation.y = .3; g.rotation.x = .08; return g; },
  lights: () => { const b = BEDS[1], g = group(cyl(.025, .03, .9, mat('#efe6d6'), b.x[0] - .12, GRASS, b.z[0] - .12, 5), cyl(.025, .03, .9, mat('#efe6d6'), b.x[1] + .12, GRASS, b.z[1] + .12, 5)), bulb = glow('#ffd28a', 5); for (let i = 0; i <= 8; i++) { const t = i / 8, lamp = ball(.03, bulb, b.x[0] - .12 + t * (b.x[1] - b.x[0] + .24), GRASS + .86 - Math.sin(t * Math.PI) * .22, b.z[0] - .12 + t * (b.z[1] - b.z[0] + .24), 0); lamp.castShadow = false; g.add(lamp); } return g; },
  // 花园等级解锁的装饰。
  birdbath: () => { const g = group(cyl(.09, .14, .55, mat('#cfc4b2'), 0, 0, 0, 8), cyl(.32, .2, .1, mat('#d8cebd'), 0, .55, 0, 10), cyl(.27, .27, .02, mat('#7fa8c8', { roughness: .1 }), 0, .62, 0, 10), ball(.05, mat('#8fb6d9'), .18, .7, .05, 0), contact(.9, .9, .3, 0, 0, .01)); g.position.set(6.15, GRASS, 4.75); return g; },
  pond: () => { const water = cyl(.85, .85, .03, mat('#5f88b0', { roughness: .08, metalness: .3 }), 0, -.005, 0, 12); water.scale.z = .7; const g = group(water); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.add(ball(.12, mat(i % 2 ? '#cfc4b2' : '#bfb3a0'), Math.cos(a) * .9, .03, Math.sin(a) * .64, 0)); } g.add(cyl(.12, .12, .01, mat('#6f9a4a'), .3, .03, .1, 7), ball(.04, mat('#fdf6ec'), .3, .06, .1, 0)); g.position.set(5.0, GRASS, -4.45); return g; },
  greenhouse: () => { const glass = new THREE.MeshStandardMaterial({ color: '#dff0ea', transparent: true, opacity: .32, roughness: .1, depthWrite: false }), frame = mat('#f4ede0'); const g = group(box(1.3, .1, 1.7, mat('#8c7a6a'), 0, 0, 0)); const pane = (w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); }; pane(1.3, .9, 0, .55, .85); pane(1.3, .9, 0, .55, -.85); pane(1.7, .9, .65, .55, 0, Math.PI / 2); pane(1.7, .9, -.65, .55, 0, Math.PI / 2); for (const [x, z] of [[-.65, -.85], [.65, -.85], [-.65, .85], [.65, .85]]) g.add(box(.05, 1.0, .05, frame, x, .1, z)); g.add(tilt(box(1.4, .04, 1.8, mat('#dff0ea', { transparent: true, opacity: .45 }), -.3, 1.18, 0), 0, 0, .5), tilt(box(1.4, .04, 1.8, mat('#dff0ea', { transparent: true, opacity: .45 }), .3, 1.18, 0), 0, 0, -.5)); for (let i = 0; i < 4; i++) g.add(ball(.12, mat(['#7fae52', '#e5484d', '#95bd60', '#f6c945'][i]), -.35 + i * .23, .25, (i % 2 - .5) * .5, 0)); g.position.set(-4.55, GRASS, -2.3); return g; },
  well: () => { const g = group(cyl(.42, .45, .4, mat('#bfb3a0'), 0, 0, 0, 9), cyl(.34, .34, .02, mat('#3d4f78', { roughness: .1 }), 0, .34, 0, 9), cyl(.03, .03, 1.1, mat('#8a5a3c'), -.4, 0, 0, 5), cyl(.03, .03, 1.1, mat('#8a5a3c'), .4, 0, 0, 5), cyl(0, .62, .3, mat('#c4472a'), 0, 1.1, 0, 4), contact(1.3, 1.3, .32, 0, 0, .01)); g.position.set(2.4, GRASS, -4.7); return g; },
};

// garden：garden.js 的 buildGarden()（要用到里面那棵大树）。onChange(list)：可以点的东西变了（交给 interact.js）。
// 花园木牌：插在花圃旁边，点开是花园的样子（等级、心意、种子、种花）。
function signpost() {
  const board = paint(128, 96, (c, w, h) => { c.fillStyle = '#e9d9b0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7d5237'; c.lineWidth = 5; c.beginPath(); c.moveTo(64, 70); c.bezierCurveTo(30, 40, 46, 16, 64, 34); c.bezierCurveTo(82, 16, 98, 40, 64, 70); c.stroke(); });
  const face = picture(.36, .27, board); face.position.set(0, .78, .032);
  const sign = group(cyl(.03, .035, .66, mat('#8a5a3c'), 0, 0, 0, 5), box(.42, .32, .05, mat('#b98a5e'), 0, .62, 0), face, contact(.5, .5, .28, 0, 0, .01));
  sign.position.set(4.45, GRASS, 4.25); sign.rotation.y = .4;
  sign.userData.entry = { label: '花园', garden: true, view: 45 };
  sign.userData.materials = own(sign);
  return sign;
}

// garden：garden.js 的 buildGarden()（要用到里面那棵大树）。onChange(list)：可以点的东西变了（交给 interact.js）。
// decor：屋里的摆设（猫出门那天，坐垫上的猫要不在）。
// who()：这台设备上的人是谁（每天上线的小鸟按人来）。
export function createPlots(scene, garden, onChange, decor, who = () => '') {
  const root = group(), beds = group(); scene.add(root); root.add(beds);
  // 花圃：深色的土 + 一圈石头。已经解锁的才翻好土（锁着时按 1 级显示：纪念花圃 + 第一块）。
  function lay(level) {
    for (const old of [...beds.children]) { beds.remove(old); old.traverse(o => o.geometry?.dispose()); }
    for (const b of bedsFor(level)) {
      const w = b.x[1] - b.x[0], d = b.z[1] - b.z[0], soil = box(w, .06, d, mat(b.id === 'memorial' ? '#5d3d28' : '#6e4a32', { roughness: 1 }), (b.x[0] + b.x[1]) / 2, GRASS - .02, (b.z[0] + b.z[1]) / 2); soil.castShadow = false; beds.add(soil);
      const edge = (x, z, i) => beds.add(ball(.075, mat(i % 2 ? '#cfc4b2' : '#bfb3a0'), x, GRASS + .03, z, 0));
      for (let x = b.x[0], i = 0; x <= b.x[1] + .01; x += .22, i++) { edge(x, b.z[0] - .04, i); edge(x, b.z[1] + .04, i + 1); }
      for (let z = b.z[0] + .22, i = 0; z < b.z[1] - .01; z += .22, i++) { edge(b.x[0] - .04, z, i); edge(b.x[1] + .04, z, i + 1); }
    }
  }
  lay(1);
  const tree = garden.userData.tree, growing = group(), sign = signpost(); root.add(growing, sign);
  // 浇过水的微光：一小团慢慢浮动的亮点。
  const sparkle = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: new THREE.Color(2.4, 2.6, 1.8), size: .05, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sparkle.frustumCulled = false; sparkle.renderOrder = 5; root.add(sparkle);
  // 稀有色的花：自己发光，四周飘着金色的小亮点（全景里也一眼看得到）。
  const shine = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: new THREE.Color(3.2, 2.6, 1.2), size: .045, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  shine.frustumCulled = false; shine.renderOrder = 5; root.add(shine);
  let data = null, dormant = false, things = [], lit = [], pour = null, guest = null, rares = [], courier = null, mill = null, flown = '';      // flown：今天这个人的小鸟已经飞来过（重画时直接停在栅栏上）

  function rebuild() {
    for (const old of [...growing.children]) { growing.remove(old); old.traverse(o => o.geometry?.dispose()); }
    things = [sign]; guest = null; rares = []; courier = null; mill = null; tree.scale.setScalar(1); delete tree.userData.entry; delete tree.userData.baseScale;
    const level = data ? levelOf(data) : 1; lay(level);
    if (data) {
      const rewards = rewardsOf(data);
      const show = (plant, model) => {
        model.userData.entry = { label: plant.hidden ? '？？？' : plant.title || floraOf(plant.species).name, plant, view: 45 }; model.userData.materials = own(model); growing.add(model); things.push(model);
        if (plant.rare && plant.stage === 'bloom' && !dormant) { for (const m of model.userData.materials) if (m.color?.getHexString() === plant.color.slice(1).toLowerCase()) { m.emissive.set(plant.color); m.emissiveIntensity = 1.5; m.userData.base.glow = 1.5; } rares.push(model); }
      };
      for (const plant of [...memorialPlants(data), ...gardenPlants(data)]) {
        const model = plantModel(plant, dormant, rewards.golden.has(plant.species)); model.position.set(plant.at[0], TOP, plant.at[1]); model.rotation.y = (plant.at[0] * 7 + plant.at[1] * 3) % .6 - .3;
        show(plant, model);
      }
      // 屋里的花盆：不受季节影响（屋里不下雪）。
      for (const plant of pottedPlants(data)) {
        const [x, y, z] = POT_AT[plant.pot], model = group(potModel(), plantModel(plant, false, rewards.golden.has(plant.species)));
        model.children[1].children[0].visible = false; model.children[1].position.y = .07; model.children[1].scale.setScalar(.6);
        model.position.set(x, y, z); show({ ...plant, at: [x, z] }, model);
      }
      // 花自己结的籽。
      for (const drop of dropsOf(data)) { const bag = pouch(); bag.position.set(drop.at[0] + .16, TOP, drop.at[1] + .16); bag.userData.entry = { label: '一颗种子', drop, view: 45 }; bag.userData.materials = own(bag); growing.add(bag); things.push(bag); }
      for (const key of decorFor(level)) growing.add(EXTRA[key]());
      for (const key of rewards.decor) { const piece = EXTRA[key](); growing.add(piece); if (key === 'windmill') mill = piece.getObjectByName('blades'); }
      // 每天上线：一只小鸟衔着种子包飞来，落在庭院灯的灯顶上（这台设备上的人今天还没收的时候）。
      if (dailyDue(data, who())) {
        const bird = animalModel('bird'); bird.scale.setScalar(2); bird.add(pouch()); bird.children.at(-1).position.set(0, .16, .1); bird.children.at(-1).scale.setScalar(.7);
        const trip = `${who()} ${new Date().toDateString()}`, born = flown === trip ? performance.now() - 3000 : performance.now(); flown = trip;
        bird.userData = { ground: GRASS + 1.6, turn: .6, size: 2, baseScale: 2, kind: 'bird', perch: [2.3, GRASS + 1.6, 5.1], born, entry: { label: '小鸟衔来一个种子包', daily: true, view: 30 } };
        bird.rotation.y = .6; bird.position.set(-5, 6, 10); bird.userData.materials = own(bird); growing.add(bird); things.push(bird); courier = bird;
      }
      // 今天的访客：站在它今天的位置，点它看看它带没带种子。
      const visitor = visitorOf(data), animal = animalModel(visitor.kind);
      animal.position.set(visitor.at[0], GRASS, visitor.at[1]); animal.rotation.y = Math.PI / 4 + Math.sin(visitor.at[0] * 3) * .5;      // 大致朝着默认镜头，脸看得见
      animal.scale.setScalar(1.7);                                 // 比真实比例大一些，全景里也认得出来
      animal.userData = { ground: GRASS, turn: animal.rotation.y, size: 1.7, baseScale: 1.7, kind: visitor.kind, entry: { label: visitor.name, visitor, view: 45 } };
      animal.userData.materials = own(animal); growing.add(animal); things.push(animal); guest = animal;
      const since = data.days?.since;
      if (since) {
        const days = dayCount(since), years = Math.max(0, Math.floor((days - 1) / 365));
        tree.userData.baseScale = 1 + Math.min(years, 5) * .07; tree.scale.setScalar(tree.userData.baseScale);
        tree.userData.entry = { label: '我们的树', view: 45, plant: { id: 'tree', title: '我们的树', date: since, days, years, stage: 'tree', note: years ? `已经长大了 ${years} 圈。` : '每满一年，它长大一圈。' } };
        tree.userData.materials = []; things.push(tree);                     // 树叶的颜色跟着季节走，不单独高亮
        for (const key of milestonesOf(days)) growing.add(EXTRA[key]());
      }
    }
    if (decor?.userData.cat) decor.userData.cat.visible = guest?.userData.kind !== 'cat';
    glint(); onChange?.(things);
  }
  // 今天浇过水的那些：算好微光的位置。
  function glint() {
    const wet = wateredToday(data); lit = things.filter(o => wet.has(o.userData.entry.plant?.id));          // 今天有人浇过就有微光
    sparkle.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(lit.length * 9), 3)); sparkle.visible = lit.length > 0;
    shine.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(rares.length * 15), 3)); shine.visible = rares.length > 0; update(0);
  }
  function update(time) {
    if (guest) idle(guest, guest.userData.kind, time);
    if (mill) mill.rotation.z = time * 1.4;
    // 衔着种子包的小鸟：先从天上飞过来（约 2.5 秒），落下之后原地蹦。
    if (courier) { const u = courier.userData, t = Math.min(1, (performance.now() - u.born) / 2500), e = 1 - Math.pow(1 - t, 3); if (t < 1) { courier.position.set(-5 + (u.perch[0] + 5) * e, 6 + (u.perch[1] - 6) * e + Math.sin(t * Math.PI) * .8, 10 + (u.perch[2] - 10) * e); } else { courier.position.set(...u.perch); idle(courier, 'bird', time); } }
    if (rares.length) {
      const b = shine.geometry.attributes.position?.array;
      if (b) { rares.forEach((object, i) => { for (let k = 0; k < 5; k++) { const t = time * .5 + i * 2.3 + k * 1.26; b[i * 15 + k * 3] = object.position.x + Math.sin(t) * .16; b[i * 15 + k * 3 + 1] = object.position.y + .25 + ((t * .3 + k * .2) % 1) * .4; b[i * 15 + k * 3 + 2] = object.position.z + Math.cos(t * 1.1) * .16; } }); shine.geometry.attributes.position.needsUpdate = true; }
    }
    if (!lit.length && !pour) return;
    const a = sparkle.geometry.attributes.position?.array;
    lit.forEach((object, i) => { const tall = object === tree ? 3.3 : .5; for (let k = 0; k < 3; k++) { const t = time * .7 + i * 1.7 + k * 2.1; a[i * 9 + k * 3] = object.position.x + Math.sin(t) * .13; a[i * 9 + k * 3 + 1] = object.position.y + tall * (.55 + .25 * Math.sin(t * 1.3 + k)); a[i * 9 + k * 3 + 2] = object.position.z + Math.cos(t * .9) * .13; } });
    if (a) sparkle.geometry.attributes.position.needsUpdate = true;
    // 浇水的那一下：被浇的那株轻轻点两下头。
    if (pour) { const t = (performance.now() - pour.start) / 900, base = pour.object.userData.baseScale ?? 1; if (t >= 1) { pour.object.scale.setScalar(base); pour = null; } else pour.object.scale.setScalar(base * (1 + Math.sin(t * Math.PI * 2) * .06 * (1 - t))); }
  }
  return {
    set(next) { data = next; rebuild(); },
    setDormant(next) { if (next !== dormant) { dormant = next; rebuild(); } },
    watered(object) { pour = { object, start: performance.now() }; glint(); },
    get sign() { return sign; },
    update,
  };
}
