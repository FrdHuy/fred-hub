// 交互：悬停高亮 + 名称标签、点击后镜头推近再打开回忆面板、门垫下的钥匙、键盘导航。
// 所有 2D 的东西（标签、面板、过渡幕、键盘用的按钮列表）都是 HTML，叠在画布上面，不在 canvas 里画。
import * as THREE from './three.js';
import { createPanel } from './panel.js';
import { unseenFor, levelOf, UNLOCKS, settle, bloomingOf } from './growth.js';
import { floraOf } from './flora.js';

const WARM = new THREE.Color('#ffb066');

// options：memory 回忆的状态（memory.js）；sound(name) 站内音效；still 减少动态效果。
// plots：花圃（plots.js），浇水后要告诉它。
export function createInteract({ stage, view, placed, host, memory, plots, sound, still }) {
  const { camera, scene, renderer } = stage, canvas = renderer.domElement, abort = new AbortController(), signal = abort.signal;
  const label = Object.assign(document.createElement('div'), { className: 'r3-label' }); label.setAttribute('aria-hidden', 'true');
  const veil = Object.assign(document.createElement('div'), { className: 'r3-veil' }); veil.setAttribute('aria-hidden', 'true');
  // 键盘 / 读屏用的导航：每个物件一个真正的按钮（看不见，但能 Tab 到）。聚焦 = 悬停，回车 = 点击。
  const nav = Object.assign(document.createElement('nav'), { className: 'r3-nav' }); nav.setAttribute('aria-label', '小屋里的物件');
  host.append(label, veil, nav);
  const panel = createPanel(host, memory);

  // 每个物件量一次：包围球（推近用）和头顶的位置（放标签用）。场景是静止的，不用每帧重算。
  scene.updateMatrixWorld(true);
  const info = new Map(), level = new Map(), isKey = object => object.userData.entry.action === 'unlock';
  // 名字：门垫锁着时叫「钥匙」，开着时叫「锁门」；别的物件就是自己的名字。
  const nameOf = object => isKey(object) ? (memory.data ? '锁门' : '钥匙') : object.userData.entry.label;
  let things = [...placed];                                 // 可以点的东西：按配置摆的物件 + 花圃里的植物（setPlants 会换掉后面这部分）
  // 量一件东西：包围球（推近用）和头顶的位置（放标签用）。会动的（飞来的小鸟）每帧重新量。
  function measure(object) {
    const perch = object.userData.perch, keep = perch && object.position.clone();
    if (perch) object.position.set(...perch);                     // 飞来的小鸟：按它要落下的地方量
    object.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3(); object.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) bounds.expandByObject(o); });
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    if (perch) { object.position.copy(keep); object.updateWorldMatrix(true, true); }
    return { center: sphere.center, radius: sphere.radius, top: new THREE.Vector3(sphere.center.x, bounds.max.y + .14, sphere.center.z) };
  }
  function enrol(object) {
    const item = Object.assign(document.createElement('button'), { type: 'button' });
    item.addEventListener('focus', () => { if (!busy) { hot = object; byKey = true; } }, { signal });
    item.addEventListener('blur', () => { if (byKey && hot === object && !busy) hot = null; }, { signal });
    item.addEventListener('click', () => activate(object), { signal });
    nav.append(item);
    info.set(object, { ...measure(object), item });
    level.set(object, 0);
  }
  placed.forEach(enrol);
  // 花圃里的植物换了一批（开锁、锁门、入冬）：旧的注销，新的登记。
  function setPlants(list) {
    for (const object of things) if (!placed.includes(object)) { info.get(object)?.item.remove(); info.delete(object); level.delete(object); if (hot === object) hot = null; }
    things = [...placed, ...list]; list.forEach(enrol); name(); dirty = true;
  }
  const name = () => { for (const object of things) info.get(object).item.textContent = nameOf(object) + (!isKey(object) && !memory.data ? '（锁着）' : ''); shown = null; };

  let hot = null, shown = null, byKey = false, busy = false, dirty = false, down = null, linger = 0;
  name(); memory.onChange(name);
  // 开着、连上了线、这台设备还没说过自己是谁：问一次。
  const askWho = () => { const data = memory.data; if (data && memory.online && !memory.me && data.people?.length && !panel.open) panel.askWho(data.people); };
  memory.onChange(() => { if (!busy) askWho(); greet(); });
  // 第一次在这台设备上进小屋：轻轻提示一次怎么玩。
  try { if (!localStorage.getItem('fred-cabin-hint')) { localStorage.setItem('fred-cabin-hint', '1'); setTimeout(() => { if (!panel.open) panel.notice(matchMedia('(pointer: coarse)').matches ? '用手指拖动转一转，两指缩放，点物件看看' : '拖动可以转一转，滚轮缩放，点物件看看'); }, 1600); } } catch {}
  // 打开小屋时的小纸条：有人送了花（点一下去花瓶那里看）；花园升级了（每台设备记着自己看到的等级）。
  let greeted = '', settling = false;
  function greet() {
    const data = memory.data, me = memory.me; if (!data || !memory.online || !me) return;
    // 结算：第一次用新规则时把旧的种子换过来；升级送种子包、攒心意送种子。
    if (!settling && settle(structuredClone(data))) { settling = true; memory.change(state => { settle(state); return state; }).catch(() => {}).finally(() => { settling = false; }); return; }
    const gifts = unseenFor(data, me), key = `${me}:${gifts.map(b => b.id).join()}`;
    if (gifts.length && key !== greeted) { greeted = key; panel.notice(`${gifts[0].from} 给你留了一束花`, { label: '去看看', run: () => { const vase = placed.find(o => o.userData.entry.memory === 'bouquets'); if (vase) activate(vase); } }); return; }
    // 花开提醒：和这台设备上次看到的比，有新开的花就提一句（种子包里的花，这时才揭晓是什么）。
    let seen = null; try { seen = JSON.parse(localStorage.getItem('fred-cabin-bloomed') ?? 'null'); } catch {}
    const open = bloomingOf(data), fresh = seen ? open.filter(p => !seen.includes(p.id)) : [];
    try { localStorage.setItem('fred-cabin-bloomed', JSON.stringify(open.map(p => p.id))); } catch {}
    if (fresh.length) { const p = fresh[0], name = floraOf(p.species).name; panel.notice(p.pack ? `种子包开花了：是${name}${p.rare ? '，还是稀有色' : ''}！` : `${p.title || name}开花了${fresh.length > 1 ? `，还有另外 ${fresh.length - 1} 株` : ''}`); return; }
    const level = levelOf(data); let was = 0; try { was = Number(localStorage.getItem('fred-cabin-level') ?? 0); localStorage.setItem('fred-cabin-level', String(level)); } catch {}
    if (was && level > was) { const got = UNLOCKS.filter(([at]) => at > was && at <= level).map(u => u[3]).join('、'); panel.notice(`花园升到 ${level} 级 · 送了你们一个种子包${got ? ` · 解锁了${got}` : ''}`); }
  }

  const pointer = new THREE.Vector2(), raycaster = new THREE.Raycaster(), spot = new THREE.Vector3();
  const aim = e => { const r = canvas.getBoundingClientRect(); pointer.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); };
  // 指针下面是哪件物件：射线打到的第一个网格，顺着父节点往上找到带配置的那一层。随墙隐去的东西不算。
  function pick() {
    raycaster.setFromCamera(pointer, camera);
    for (const hit of raycaster.intersectObjects(things.filter(o => !o.userData.hidden), true)) {
      for (let o = hit.object; o; o = o.parent) if (o.userData.entry) return o;
    }
    return null;
  }
  // 手指点不准：没正好点中时，找离手指最近的物件（屏幕上 40 像素以内，看物件的中心和头顶）。
  function nearest(e) {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, gap = 40;
    for (const object of things) {
      if (object.userData.hidden) continue; const { center, top } = info.get(object) ?? {}; if (!center) continue;
      for (const point of [center, top]) { spot.copy(point).project(camera); if (spot.z > 1) continue; const d = Math.hypot((spot.x + 1) / 2 * r.width - x, (1 - spot.y) / 2 * r.height - y); if (d < gap) { gap = d; best = object; } }
    }
    return best;
  }
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; aim(e); dirty = true; byKey = false; }, { signal });
  canvas.addEventListener('pointerleave', () => { if (!byKey && !busy) { hot = null; dirty = false; } }, { signal });
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; }, { signal });
  // 点击 = 按下和抬起几乎在同一处；拖动是在转镜头，不算点击。
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
    down = null; aim(e); byKey = false;
    const object = pick() ?? (e.pointerType === 'touch' ? nearest(e) : null); if (object) activate(object); else if (!busy) hot = null;
  }, { signal });
  // 方向键在物件之间移动；Esc 放开当前选中的物件。（面板开着时由 panel.js 自己处理按键。）
  document.addEventListener('keydown', e => {
    if (host.hidden || busy || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('.site-header')) return;
    const items = [...nav.children], at = items.indexOf(document.activeElement);
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1; items[(at + step + items.length) % items.length].focus({ preventScroll: true }); }
    else if (e.key === 'Escape' && at >= 0) items[at].blur();
  }, { signal });

  // 面板关上之后：镜头拉回全景，焦点还给刚才那件物件。
  const leave = object => () => { hot = null; view.back().then(() => { busy = false; dirty = true; askWho(); }); if (byKey) info.get(object)?.item.focus({ preventScroll: true }); };
  // 点中物件。
  //   门垫：锁着 → 递上钥匙（输入暗号）；开着 → 问要不要锁门。
  //   别的物件：锁着 → 不打开，把目光引到门垫上；开着 → 镜头推近，打开它装着的回忆。
  async function activate(object) {
    if (busy) return;
    const entry = object.userData.entry, { center, radius } = info.get(object);
    if (!isKey(object) && !memory.data) { hot = placed.find(isKey) ?? object; byKey = false; linger = performance.now() + 1800; return; }
    hot = object; busy = true; sound?.('key'); canvas.style.cursor = '';
    const facing = entry.turn || 0, azimuth = (entry.view ?? facing + (45 - facing) * .35) * Math.PI / 180;       // 从物件正面偏向默认视角的方向看过去
    const small = !entry.memory && !isKey(object), narrow = host.clientWidth < host.clientHeight * .8;
    await view.closeUp(center, Math.max(radius, entry.memory ? 1.5 : entry.plant ? .75 : 1), azimuth, entry.wall ? 77 : small && narrow ? 50 : 64, !isKey(object));       // 墙上的东西平着看；手机上看花草从高处往下看，不被灌木挡住       // 挂在墙上的东西平着看；给面板让出位置
    if (isKey(object)) { if (memory.data) panel.askLock(() => memory.lock(), leave(object)); else panel.askKey(async phrase => { const right = await memory.unlock(phrase); sound?.(right ? 'ok' : 'error'); return right; }, leave(object)); }
    else if (entry.garden) panel.showGarden(leave(object));
    else if (entry.visitor) panel.showVisitor(entry.visitor, leave(object));
    else if (entry.daily || entry.drop) panel.showClaim(entry, leave(object));
    else if (entry.plant) panel.showPlant(entry.plant, memory.data, () => { sound?.('ok'); plots.watered(object); }, leave(object));
    else panel.showMemory(entry, memory.data, leave(object));
  }
  // 回到小屋（从别的页面进来）：幕布从来处的底色淡开；面板关掉，镜头如果还停在特写就拉回全景。
  function arrive(color) {
    hot = null; byKey = false; linger = 0; panel.close();
    if (color) veil.style.background = color;
    veil.classList.add('is-on', 'is-cut'); void veil.offsetWidth; veil.classList.remove('is-on', 'is-cut');
    if (view.close) { busy = true; view.back().then(() => { busy = false; }); } else busy = false;
  }

  function update() {
    if (dirty && !busy) { dirty = false; hot = pick(); canvas.style.cursor = hot ? 'pointer' : ''; }
    if (linger && performance.now() > linger) { linger = 0; if (!byKey && !busy) { hot = null; dirty = true; } }
    // 高亮：被指着的物件泛起一层暖光、微微放大（灯和屏幕则更亮一点）；离开后慢慢退回去。
    for (const object of things) {
      const now = level.get(object), want = object === hot && !object.userData.hidden ? 1 : 0;
      if (Math.abs(want - now) < .002) continue;
      const h = still ? want : now + (want - now) * .16; level.set(object, Math.abs(want - h) < .002 ? want : h);
      for (const m of object.userData.materials) { if (!m.emissive) continue; const glow = m.userData.base.glow; if (glow) m.emissiveIntensity = glow * (1 + .7 * h); else { m.emissive.copy(WARM); m.emissiveIntensity = .3 * h; } }
      object.scale.setScalar((object.userData.baseScale ?? 1) * (1 + .02 * h));
    }
    // 名称标签：把物件头顶的三维位置投影到屏幕，HTML 标签跟着走。锁着的回忆带一把小锁。
    const named = hot && !panel.open && !hot.userData.hidden && !(busy && !linger) ? hot : null;
    if (named !== shown) { shown = named; label.classList.toggle('is-on', !!named); if (named) { label.textContent = nameOf(named); label.classList.toggle('is-locked', !isKey(named) && !memory.data); } }
    if (shown) { spot.copy(info.get(shown).top).project(camera); label.style.transform = `translate(${((spot.x + 1) / 2 * host.clientWidth).toFixed(1)}px,${((1 - spot.y) / 2 * host.clientHeight).toFixed(1)}px) translate(-50%,-100%)`; }
  }
  return { update, arrive, setPlants, dispose() { abort.abort(); panel.close(); label.remove(); veil.remove(); nav.remove(); } };
}
