// 3D 小屋的入口。main.js 在进入 #/room 时才动态加载这个文件（以及 Three.js），其他页面不受影响。
//
//   config.js    物件 ↔ 回忆的对应（增删物件改这里）
//   growth.js    花园的规则（按天数生长、里程碑、浇水）；plots.js 花圃和植物
//   memory.js    回忆锁着还是开着（暗号、记住 7 天）；vault.js 加解密；panel.js 回忆面板和钥匙；memories/ 密文
//   scene.js     渲染器、天空、悬浮地块、小屋
//   garden.js    花园
//   decor.js     不对应模块的摆设
//   objects/     每件可点击的物件一个文件 + 注册表
//   lights.js    灯光与「时刻 / 天气」预设（MOODS）
//   weather.js   雨、雪、花瓣、落叶、萤火虫；sky.js 云和云影；seasonal.js 季节专属的摆设；moodbar.js 左下角的切换图标
//   effects.js   光束、微尘（第 3 阶段：Bloom）
//   view.js      镜头：旋转 / 缩放限制、推近与拉回
//   cutaway.js   挡住视线的墙自动隐去（所以能转到屋后）
//   interact.js  悬停高亮、名称标签、点击、键盘
//   quality.js   性能档位与自动降级（enter.js 先用它判断要不要加载 3D）
//   enter.js     main.js 调用的入口；flat.js 是没有 WebGL 时的静态版
import * as THREE from './three.js';
import { objects, mood } from './config.js';
import { createStage, buildIsland, buildHouse } from './scene.js';
import { buildGarden, setSeason } from './garden.js';
import { buildDecor } from './decor.js';
import { placeObjects } from './objects/index.js';
import { createLights, MOODS } from './lights.js';
import { createWeather } from './weather.js';
import { createMoodbar } from './moodbar.js';
import { createSky } from './sky.js';
import { createSeasonal } from './seasonal.js';
import { createEffects } from './effects.js';
import { createView } from './view.js';
import { createCutaway } from './cutaway.js';
import { createInteract } from './interact.js';
import { createMemory } from './memory.js';
import { createPlots } from './plots.js';
import { detect, createQuality } from './quality.js';

// options：{ open(entry), tint(moduleId), sound(name) }，由 main.js 提供（见 interact.js）。
export function mountRoom(host, options = {}) {
  const stage = createStage(host), { renderer, scene, camera } = stage;
  const house = buildHouse(), decor = buildDecor(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const garden = buildGarden();
  scene.add(buildIsland(), house, garden, decor);
  const placed = placeObjects(scene, objects);
  const lights = createLights(stage);                             // 要在物件之后：灯装在物件留下的灯位上
  lights.setMood(mood);
  const weather = createWeather(scene, still), sky = createSky(scene, still), seasonal = createSeasonal(scene, still, { flash: k => lights.flash(k) });
  const effects = createEffects(stage, lights.sunDirection, still);
  const view = createView(stage, host, still);
  const cutaway = createCutaway(house, decor.userData.onWall, placed);
  // 回忆：锁着时屋子是空的；开锁后每件物件把自己「住进人」的样子显出来（物件上的 userData.setUnlocked）。
  const memory = createMemory(), lived = [...placed, decor];
  memory.onChange(data => { for (const object of lived) object.userData.setUnlocked?.(data, memory, () => { if (!frame) render(); }); plots.set(data); host.dataset.home = data ? 'open' : 'locked'; if (!frame) render(); });
  // 花圃：锁着时是空的土；开锁后按日期长出植物。可以点的植物变了就告诉 interact。
  let interact = null;
  const plots = createPlots(scene, garden, list => interact?.setPlants(list), decor, () => memory.me);
  interact = createInteract({ stage, view, placed, host, still, memory, plots, sound: options.sound });
  plots.set(null);                                                // 先登记花园木牌（锁着时点它会提示去拿钥匙）
  const clock = new THREE.Clock();

  // 渲染循环：只有「在小屋这一页」并且「标签页可见」时才跑，其余时间完全停下，不耗电。
  let frame = 0, wanted = false;
  const fitCanvas = () => { view.resize(); effects.resize(host.clientWidth || 1, host.clientHeight || 1); };
  // 性能档位：先按设备给一个起点，跑起来之后帧率不够再自动往下降。
  const quality = createQuality(options.quality ?? detect(), { renderer, sun: lights.sun, shadowLamps: lights.shadowLamps, effects: { setBloom: effects.setBloom, setDust(share) { effects.setDust(share); weather.setShare(share); } } }, fitCanvas);
  fitCanvas();
  const render = () => { view.update(); cutaway.update(camera, view.look); interact.update(); const time = clock.getElapsedTime(); effects.update(time); weather.update(time); sky.update(time, camera); seasonal.update(time); plots.update(time); effects.render(); };
  let last = 0;
  const tick = now => { frame = requestAnimationFrame(tick); if (last) quality.sample(now - last); last = now; render(); };
  const sync = () => { cancelAnimationFrame(frame); frame = 0; last = 0; quality.rest(); if (wanted && !document.hidden) frame = requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', sync);
  const observer = new ResizeObserver(() => { fitCanvas(); if (!frame) render(); });
  observer.observe(host);
  // 时刻 / 天气：一条预设管到底——灯和天空（lights）、花园的颜色（garden）、窗口的光束和微尘（effects）、落下来的东西（weather）。
  // 上次选的记在这台设备上；没选过就用 config.js 里的默认值。
  let current = mood;
  try { const saved = localStorage.getItem('fred-room-mood'); if (saved && MOODS[saved]) current = saved; } catch {}
  function applyMood(name) {
    const look = lights.setMood(name); current = name;
    setSeason(garden, house, look.garden); effects.setSun(lights.sunDirection, look.sun.color, look.beam, look.dust); weather.set(look.weather); sky.set(look, lights.sunDirection); seasonal.set(name); plots.setDormant(!!look.garden.snow);
    host.style.background = look.sky[1]; host.style.setProperty('--r3-ink', look.ink ?? '#f6efe2');
    if (!frame) render();
  }
  // 换的时候画面先暗一下再亮起来，像翻过一页。
  let turning = 0;
  const moodbar = createMoodbar(host, MOODS, current, name => {
    try { localStorage.setItem('fred-room-mood', name); } catch {}
    clearTimeout(turning);
    if (still) { applyMood(name); return; }
    host.classList.add('is-turning'); turning = setTimeout(() => { applyMood(name); host.classList.remove('is-turning'); }, 240);
  });
  applyMood(current);
  host.dataset.home = 'locked'; memory.resume();                  // 这台设备 7 天内开过锁：直接打开
  render();                                                       // 先画一帧（顺便编译着色器），main.js 再把画布淡入

  return {
    stage, view, placed, quality, applyMood, memory,
    // from：来处页面的底色（幕布从这个颜色淡开）。
    start(from) { wanted = true; fitCanvas(); interact.arrive(from); sync(); },
    stop() { wanted = false; sync(); },
    dispose() {
      wanted = false; sync(); clearTimeout(turning); moodbar.dispose(); interact.dispose(); observer.disconnect(); document.removeEventListener('visibilitychange', sync); view.controls.dispose();
      scene.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material ?? [])) { m.map?.dispose(); m.dispose(); } });
      effects.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
