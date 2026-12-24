// Core Game Engine: Sprites, Save/Load, Settings, Zones, Economy, Combat, AI, Render & UI
(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  const miniCanvas = document.getElementById('minimapCanvas');
  const miniCtx = miniCanvas.getContext('2d');
  const pdCanvas = document.getElementById('paperdollCanvas');
  const pdCtx = pdCanvas.getContext('2d');
  const portCanvas = document.getElementById('portraitCanvas');
  const portCtx = portCanvas.getContext('2d');

  // ==========================================
  // 0. 고밀도 2.5D 무사 & 야생 맹수 프리렌더링 텍스처 베이킹 엔진
  // ==========================================
  const customSheets = { hero: null, monster: null, prop: null };
  const bakedWarriorCache = new Map();
  const bakedCreatureCache = new Map();

  const spriteAssets = {
    loaded: false,
    hero_low: { idle: [], walk: [], slash: [], slam: [] },
    hero_mid: { idle: [], walk: [], slash: [], slam: [] },
    hero_jade: { idle: [], walk: [], slash: [], slam: [] },
    hero_abyss: { idle: [], walk: [], slash: [], slam: [] },
    hero_high: { idle: [], walk: [], slash: [], slam: [] },
    hero_jeongpa_high: { idle: [], walk: [], slash: [], slam: [] },
    hero_sapa_high: { idle: [], walk: [], slash: [], slam: [] },
    hero_blade_jeongpa: { idle: [], walk: [], slash: [], slam: [] },
    hero_blade_sapa: { idle: [], walk: [], slash: [], slam: [] },
    hero_blade_cheonma: { idle: [], walk: [], slash: [], slam: [] },
    heroAnchors: {},
    monsters: { RABBIT: [], DEER: [], WOLF: [], CROSSBOWMAN: [], DARK_SHAMAN: [], BLOOD_WARRIOR: [], DEMON_GUARD: [] },
    hero8: { S: [], SE: [], E: [], NE: [], N: [], ATK: [] },
    hero8_sapa: { S: [], SE: [], E: [], NE: [], N: [], ATK: [] },
    hero8_cm: { S: [], SE: [], E: [], NE: [], N: [], ATK: [] },
    mobDir: {},
    bossDir: {},
    miniboss: { idle: [], walk: [], slash: [], aura: [], burst: [], dash: [], hit: [], down: [] },
    bosses: {},
    items: {},
    tiles: {},
    sanctum: {},
    props: {},
    vfx: {},
    martialIcons: {},
    weapons: {},
    npcs: {},
    npcPortraits: {}
  };

  function loadImg(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  (async function initSpriteAssets() {
    try {
      const res = await fetch('assets/sprites/manifest.json');
      if (!res.ok) return;
      const manifest = await res.json();
      const tasks = [];
      const anchors = manifest.heroAnchors || {};
      spriteAssets.heroAnchors = anchors;

      for (const hKey of ['hero_low', 'hero_mid', 'hero_jade', 'hero_abyss', 'hero_high', 'hero_jeongpa_high', 'hero_sapa_high', 'hero_blade_jeongpa', 'hero_blade_sapa', 'hero_blade_cheonma']) {
        if (!manifest[hKey]) continue;
        for (const [anim, list] of Object.entries(manifest[hKey])) {
          spriteAssets[hKey][anim] = new Array(list.length);
          list.forEach((src, i) => {
            tasks.push(loadImg(src).then(img => {
              if (img && anchors[src]) {
                img._ax = anchors[src][0];
                img._ay = anchors[src][1];
              }
              spriteAssets[hKey][anim][i] = img;
            }));
          });
        }
      }
      if (manifest.monsters) {
        for (const [mKey, list] of Object.entries(manifest.monsters)) {
          spriteAssets.monsters[mKey] = new Array(list.length);
          list.forEach((src, i) => {
            tasks.push(loadImg(src).then(img => { spriteAssets.monsters[mKey][i] = img; }));
          });
        }
      }
      if (manifest.miniboss) {
        for (const [anim, list] of Object.entries(manifest.miniboss)) {
          spriteAssets.miniboss[anim] = new Array(list.length);
          list.forEach((src, i) => {
            tasks.push(loadImg(src).then(img => { spriteAssets.miniboss[anim][i] = img; }));
          });
        }
      }
      if (manifest.items) {
        for (const [itype, rarMap] of Object.entries(manifest.items)) {
          spriteAssets.items[itype] = {};
          for (const [irar, src] of Object.entries(rarMap)) {
            tasks.push(loadImg(src).then(img => { spriteAssets.items[itype][irar] = img; }));
          }
        }
      }
      const h8Anchors = manifest.hero8Anchors || {};
      for (const h8Cat of ['hero8', 'hero8_sapa', 'hero8_cm']) {
        if (!manifest[h8Cat]) continue;
        for (const [dKey, list] of Object.entries(manifest[h8Cat])) {
          spriteAssets[h8Cat][dKey] = new Array(list.length);
          list.forEach((src, i) => {
            tasks.push(loadImg(src).then(img => {
              if (img && h8Anchors[src]) {
                img._ax = h8Anchors[src][0];
                img._ay = h8Anchors[src][1];
              }
              spriteAssets[h8Cat][dKey][i] = img;
            }));
          });
        }
      }
      for (const dirCat of ['mobDir', 'bossDir']) {
        if (!manifest[dirCat]) continue;
        for (const [entKey, mapObj] of Object.entries(manifest[dirCat])) {
          spriteAssets[dirCat][entKey] = {};
          for (const [pKey, srcOrList] of Object.entries(mapObj)) {
            const list = Array.isArray(srcOrList) ? srcOrList : [srcOrList];
            spriteAssets[dirCat][entKey][pKey] = new Array(list.length);
            list.forEach((src, i) => {
              tasks.push(loadImg(src).then(img => { spriteAssets[dirCat][entKey][pKey][i] = img; }));
            });
          }
        }
      }
      for (const cat of ['tiles', 'sanctum', 'props', 'vfx', 'martialIcons', 'weapons', 'npcs', 'npcPortraits', 'bosses']) {
        if (!manifest[cat]) continue;
        for (const [k, src] of Object.entries(manifest[cat])) {
          tasks.push(loadImg(src).then(img => { spriteAssets[cat][k] = img; }));
        }
      }

      await Promise.all(tasks);
      spriteAssets.loaded = true;
      const statusEl = document.getElementById('customAssetStatus');
      if (statusEl) statusEl.textContent = '(고밀도 스프라이트 에셋 로드 완료!)';
      if (spriteAssets.items.POTION && spriteAssets.items.POTION.COMMON) {
        const potIcon = document.querySelector('#slotPotion .q-icon');
        if (potIcon) potIcon.innerHTML = `<img src="${manifest.items.POTION.COMMON}" style="width:22px;height:22px;object-fit:contain;vertical-align:middle;">`;
      }
      if (typeof updateHUD === 'function') updateHUD();
    } catch (err) {
      console.warn('Sprite manifest load skipped, using procedural fallback:', err);
    }
  })();

  const grainPatternCanvas = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const gctx = c.getContext('2d');
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const v = ((x * 73 + y * 139 + (x ^ y) * 31) % 255);
        gctx.fillStyle = v > 128 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.085)';
        gctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  })();

  function removeBlackBackground(img) {
    const off = document.createElement('canvas');
    off.width = img.width; off.height = img.height;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);
    const imgData = octx.getImageData(0, 0, off.width, off.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const maxC = Math.max(d[i], d[i + 1], d[i + 2]);
      if (maxC < 16) d[i + 3] = 0;
      else if (maxC < 34) d[i + 3] = Math.round(((maxC - 16) / 18) * 255);
    }
    octx.putImageData(imgData, 0, 0);
    return off;
  }

  window.loadCustomSheet = function(slot, input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        customSheets[slot] = removeBlackBackground(img);
        document.getElementById('lbl_' + slot).classList.add('loaded');
        document.getElementById('customAssetStatus').textContent = '(외부 시트 적용됨)';
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  // 범용 방향성 투영 그림자(Cast Shadow) & 접지 음영(Ambient Occlusion) 헬퍼 (사전 베이킹 텍스처로 매 프레임 그라데이션 할당 제거)
  const _castShadowTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(6, 6, 5, 1)');
    grad.addColorStop(0.65, 'rgba(6, 6, 5, 0.55)');
    grad.addColorStop(1, 'rgba(6, 6, 5, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return c;
  })();

  const _aoShadowTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0, 0, 0, 1)';
    g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
    return c;
  })();

  function drawUniversalCastShadow(c, sx, sy, baseRadiusX, baseRadiusY, heightFactor = 1.0, alpha = 0.52) {
    const prevAlpha = c.globalAlpha;
    const rx = baseRadiusX * (0.95 + heightFactor * 0.25);
    const ry = baseRadiusY * (0.95 + heightFactor * 0.2);

    c.save();
    c.translate(sx + 10 * heightFactor, sy + 4 * heightFactor);
    c.transform(1, 0, 0.58 * heightFactor, 0.42, 0, 0);
    c.globalAlpha = prevAlpha * alpha;
    c.drawImage(_castShadowTex, -rx * 1.1, -ry * 1.1, rx * 2.2, ry * 2.2);
    c.restore();

    const aoRx = baseRadiusX * 0.72;
    const aoRy = baseRadiusY * 0.72 * 0.36;
    c.globalAlpha = prevAlpha * Math.min(0.75, alpha * 1.15);
    c.drawImage(_aoShadowTex, sx - aoRx, sy + 1 - aoRy, aoRx * 2, aoRy * 2);
    c.globalAlpha = prevAlpha;
  }

  function getBakedHDWarriorSprite(facingAngle, stridePhase, swingRatio, swingDir, gear, isWhirl) {
    const TWO_PI = Math.PI * 2;
    const normStride = stridePhase > 0 ? (((stridePhase % TWO_PI) + TWO_PI) % TWO_PI) : 0;
    const dirBucket = Math.round((((facingAngle * 180 / Math.PI) % 360 + 360) % 360) / 15) * 15;
    const strideBucket = stridePhase > 0 ? Math.round((normStride / TWO_PI) * 12) : 0;
    const swingBucket = swingRatio > 0 ? Math.round(swingRatio * 8) : 0;
    const key = [
      dirBucket, strideBucket, swingBucket, swingDir,
      gear.armorColor, gear.trimColor, gear.bladeColor, gear.runeColor,
      gear.isGrandmaster ? 'GM' : 'BASE', isWhirl ? 'W' : 'N'
    ].join('|');

    if (bakedWarriorCache.has(key)) return bakedWarriorCache.get(key);

    const w = 136, h = 148;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const bctx = off.getContext('2d');

    const ox = 62, oy = 122;
    const dirX = Math.cos(facingAngle);
    const dirY = Math.sin(facingAngle);
    const isBackView = dirY < -0.28;

    drawUniversalCastShadow(bctx, ox, oy, 18, 12, 1.15, 0.56);

    const walkBob = stridePhase > 0 ? Math.abs(Math.sin(stridePhase)) * 5.2 : 0;
    const legA = stridePhase > 0 ? Math.sin(stridePhase) * 8.5 : 0;
    const legB = -legA;

    function drawLeg(lx, swing) {
      bctx.save();
      bctx.translate(ox + lx, oy - 22 + swing * 0.45);
      const legGrad = bctx.createLinearGradient(-6, 0, 6, 0);
      legGrad.addColorStop(0, '#1a1d21');
      legGrad.addColorStop(0.35, '#4b5563');
      legGrad.addColorStop(0.75, '#272c32');
      legGrad.addColorStop(1, '#121417');
      bctx.fillStyle = legGrad;
      bctx.strokeStyle = '#0d0f11';
      bctx.lineWidth = 1.6;
      bctx.beginPath();
      bctx.roundRect(-5.5, 0, 11, 21, 3);
      bctx.fill(); bctx.stroke();
      bctx.fillStyle = gear.trimColor;
      bctx.fillRect(-5, 8, 10, 3);
      bctx.restore();
    }
    drawLeg(-6.5, legA);
    drawLeg( 6.5, legB);

    if (gear.isGrandmaster || isBackView) {
      const capeGrad = bctx.createLinearGradient(ox - 16, oy - 54, ox + 16, oy - 10);
      capeGrad.addColorStop(0, gear.isGrandmaster ? '#8a1c24' : '#3b2818');
      capeGrad.addColorStop(0.6, gear.isGrandmaster ? '#540e13' : '#26190e');
      capeGrad.addColorStop(1, '#140c07');
      bctx.fillStyle = capeGrad;
      bctx.strokeStyle = 'rgba(0,0,0,0.65)';
      bctx.lineWidth = 1.5;
      bctx.beginPath();
      bctx.moveTo(ox - 12, oy - 48 - walkBob);
      bctx.lineTo(ox + 12, oy - 48 - walkBob);
      bctx.quadraticCurveTo(ox + 18 - dirX * 8, oy - 26, ox + 15 - dirX * 6, oy - 11 - walkBob * 0.4);
      bctx.lineTo(ox - 15 - dirX * 6, oy - 11 - walkBob * 0.4);
      bctx.quadraticCurveTo(ox - 18 - dirX * 8, oy - 26, ox - 12, oy - 48 - walkBob);
      bctx.closePath();
      bctx.fill(); bctx.stroke();
    }

    const torsoGrad = bctx.createLinearGradient(ox - 13, oy - 52, ox + 13, oy - 20);
    torsoGrad.addColorStop(0, '#8d99ae');
    torsoGrad.addColorStop(0.28, gear.armorColor);
    torsoGrad.addColorStop(0.75, '#1c2127');
    torsoGrad.addColorStop(1, '#0e1114');

    bctx.save();
    bctx.fillStyle = torsoGrad;
    bctx.strokeStyle = gear.trimColor;
    bctx.lineWidth = 1.7;
    bctx.beginPath();
    bctx.roundRect(ox - 12, oy - 50 - walkBob, 24, 29, 4);
    bctx.fill();
    bctx.globalAlpha = 0.45;
    bctx.drawImage(grainPatternCanvas, ox - 12, oy - 50 - walkBob, 24, 29);
    bctx.globalAlpha = 1;
    bctx.stroke();

    if (!isBackView) {
      bctx.strokeStyle = gear.trimColor;
      bctx.lineWidth = 1.4;
      bctx.beginPath();
      bctx.moveTo(ox - 5 + dirX * 2, oy - 48 - walkBob);
      bctx.lineTo(ox + 4 + dirX * 2, oy - 34 - walkBob);
      bctx.stroke();
    }
    bctx.fillStyle = '#3b2611';
    bctx.fillRect(ox - 12, oy - 34 - walkBob, 24, 4.5);
    bctx.fillStyle = '#fcc419';
    bctx.fillRect(ox + dirX * 3 - 3, oy - 34.5 - walkBob, 6, 5.5);

    function drawPauldron(px, py) {
      const pGrad = bctx.createRadialGradient(px - 2.5, py - 2.5, 1, px, py, 8);
      pGrad.addColorStop(0, '#d8dee9');
      pGrad.addColorStop(0.45, gear.armorColor);
      pGrad.addColorStop(1, '#14171a');
      bctx.fillStyle = pGrad;
      bctx.strokeStyle = gear.trimColor;
      bctx.lineWidth = 1.5;
      bctx.beginPath(); bctx.arc(px, py, 7.2, 0, Math.PI * 2);
      bctx.fill(); bctx.stroke();
    }
    drawPauldron(ox - 14, oy - 45 - walkBob);
    drawPauldron(ox + 14, oy - 45 - walkBob);

    const headX = ox + dirX * 2;
    const headY = oy - 58 - walkBob;

    const skinGrad = bctx.createRadialGradient(headX - 2.5, headY - 2.5, 1, headX, headY, 8.5);
    skinGrad.addColorStop(0, '#f4d3b8');
    skinGrad.addColorStop(0.7, '#d4a37f');
    skinGrad.addColorStop(1, '#8c5e3c');

    bctx.fillStyle = isBackView ? '#181a1f' : skinGrad;
    bctx.beginPath(); bctx.arc(headX, headY, 7.6, 0, Math.PI * 2); bctx.fill();

    const hairGrad = bctx.createLinearGradient(headX - 8, headY - 12, headX + 8, headY);
    hairGrad.addColorStop(0, '#343a40');
    hairGrad.addColorStop(0.5, '#181a1f');
    hairGrad.addColorStop(1, '#090a0c');
    bctx.fillStyle = hairGrad;
    bctx.beginPath(); bctx.arc(headX, headY - 1.5, 8.2, isBackView ? 0 : Math.PI, Math.PI * 2); bctx.fill();
    bctx.beginPath(); bctx.arc(headX, headY - 9.5, 3.8, 0, Math.PI * 2); bctx.fill();

    bctx.fillStyle = gear.trimColor;
    bctx.fillRect(headX - 8, headY - 3.5, 16, 2.6);

    const swingOffset = swingRatio > 0 ? (swingRatio - 0.5) * 2.6 * swingDir : -0.55;
    const weaponAng = isWhirl ? (stridePhase * 3.5) : (facingAngle + swingOffset);

    bctx.save();
    bctx.translate(ox + dirX * 9, oy - 36 - walkBob);
    bctx.rotate(weaponAng);

    bctx.fillStyle = '#4a3014'; bctx.fillRect(-9, -2.5, 10, 5);
    bctx.fillStyle = gear.trimColor; bctx.fillRect(0, -8, 4.5, 16);

    const bladeGrad = bctx.createLinearGradient(4, -4, 4, 4);
    bladeGrad.addColorStop(0, '#ffffff');
    bladeGrad.addColorStop(0.5, gear.bladeColor);
    bladeGrad.addColorStop(1, '#6c757d');
    bctx.fillStyle = bladeGrad;
    bctx.beginPath();
    bctx.moveTo(4, -4); bctx.lineTo(46, -2.2); bctx.lineTo(54, 0); bctx.lineTo(46, 2.2); bctx.lineTo(4, 4);
    bctx.closePath(); bctx.fill();

    bctx.shadowColor = gear.runeColor;
    bctx.shadowBlur = 8;
    bctx.fillStyle = gear.runeColor;
    bctx.fillRect(7, -1.2, 36, 2.4);
    bctx.restore();
    bctx.restore();

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = w; finalCanvas.height = h;
    const fctx = finalCanvas.getContext('2d');
    fctx.filter = 'contrast(1.12) saturate(1.08)';
    fctx.drawImage(off, 0, 0);

    if (bakedWarriorCache.size > 600) bakedWarriorCache.clear();
    bakedWarriorCache.set(key, finalCanvas);
    return finalCanvas;
  }

  function getBakedHDCreatureSprite(type, facingAngle, stridePhase, aiState) {
    const TWO_PI = Math.PI * 2;
    const normStride = (((stridePhase % TWO_PI) + TWO_PI) % TWO_PI);
    const dirBucket = Math.round((((facingAngle * 180 / Math.PI) % 360 + 360) % 360) / 20) * 20;
    const strideBucket = Math.round((normStride / TWO_PI) * 10);
    const key = `${type}|${dirBucket}|${strideBucket}|${aiState}`;
    if (bakedCreatureCache.has(key)) return bakedCreatureCache.get(key);

    const w = 120, h = 112;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const c = off.getContext('2d');

    const ox = 60, oy = 88;
    const flipX = Math.cos(facingAngle) < 0;
    const walkBob = stridePhase > 0 ? Math.abs(Math.sin(stridePhase)) * 3.8 : Math.abs(Math.sin(stridePhase * 0.4)) * 1.2;
    const legSwing = stridePhase > 0 ? Math.sin(stridePhase) * 6.5 : 0;

    drawUniversalCastShadow(c, ox, oy, 17, 10, 0.95, 0.5);

    c.save();
    c.translate(ox, oy - walkBob);
    if (flipX) c.scale(-1, 1);

    if (type === 'RABBIT') {
      c.fillStyle = '#5c4f44';
      c.beginPath(); c.ellipse(-7 - legSwing * 0.4, -5, 6, 4.5, -0.3, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse( 7 + legSwing * 0.4, -4, 4, 4.5,  0.2, 0, Math.PI * 2); c.fill();
      const rGrad = c.createRadialGradient(-3, -15, 2, 0, -12, 14);
      rGrad.addColorStop(0, '#b5a394'); rGrad.addColorStop(0.65, '#8c7a6b'); rGrad.addColorStop(1, '#423830');
      c.fillStyle = rGrad; c.strokeStyle = '#1f1a16'; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(0, -12, 12, 8.5, -0.15, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.arc(9, -18, 6.5, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#a89585';
      c.beginPath(); c.ellipse(6, -28, 2.4, 7.5, -0.25, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(10, -27, 2.2, 7.0,  0.05, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#ff6b6b'; c.fillRect(12, -20, 2.2, 2.2);
    } else if (type === 'DEER') {
      c.strokeStyle = '#3b2616'; c.lineWidth = 3.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-10, -13); c.lineTo(-12 - legSwing * 0.5, 0); c.stroke();
      c.beginPath(); c.moveTo(-5,  -13); c.lineTo(-3  + legSwing * 0.5, 0); c.stroke();
      c.beginPath(); c.moveTo( 7,  -13); c.lineTo( 5  - legSwing * 0.5, 0); c.stroke();
      c.beginPath(); c.moveTo( 11, -13); c.lineTo(13  + legSwing * 0.5, 0); c.stroke();
      const dGrad = c.createLinearGradient(0, -26, 0, -10);
      dGrad.addColorStop(0, '#a67b5b'); dGrad.addColorStop(0.6, '#7a5436'); dGrad.addColorStop(1, '#3d2817');
      c.fillStyle = dGrad; c.strokeStyle = '#24160b'; c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(0, -18, 16, 9.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#f3dfc1';
      c.beginPath(); c.arc(-4, -20, 1.8, 0, Math.PI * 2); c.arc(2, -18, 1.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = dGrad;
      c.beginPath(); c.ellipse(14, -25, 7.5, 6, -0.35, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#e6ccb2'; c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(13, -30); c.lineTo(10, -42);
      c.moveTo(11.5, -35); c.lineTo(16, -40);
      c.moveTo(10.5, -39); c.lineTo(7, -43);
      c.stroke();
    } else {
      const isAlpha = type === 'ALPHA_WOLF';
      const furMain = isAlpha ? '#2a2e35' : '#6c757d';
      const furHi   = isAlpha ? '#5c6370' : '#adb5bd';
      const furDark = isAlpha ? '#0d0f12' : '#343a40';
      const eyeGlow = aiState === 'CHASE' || isAlpha ? '#ff3b3b' : '#ffd43b';

      c.strokeStyle = furDark; c.lineWidth = isAlpha ? 4.2 : 3.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-12, -14); c.lineTo(-14 - legSwing * 0.6, 0); c.stroke();
      c.beginPath(); c.moveTo(-6,  -14); c.lineTo(-4  + legSwing * 0.6, 0); c.stroke();
      c.beginPath(); c.moveTo( 8,  -14); c.lineTo( 6  - legSwing * 0.6, 0); c.stroke();
      c.beginPath(); c.moveTo( 13, -14); c.lineTo(15  + legSwing * 0.6, 0); c.stroke();

      c.fillStyle = furMain; c.strokeStyle = furDark; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(-19, -20, 8, 4.2, -0.45, 0, Math.PI * 2); c.fill(); c.stroke();

      const wGrad = c.createLinearGradient(0, -30, 0, -10);
      wGrad.addColorStop(0, furHi); wGrad.addColorStop(0.5, furMain); wGrad.addColorStop(1, furDark);
      c.fillStyle = wGrad;
      c.beginPath(); c.ellipse(0, -20, 18, 10.5, 0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 0.4;
      c.drawImage(grainPatternCanvas, -18, -30, 36, 20);
      c.globalAlpha = 1;
      c.stroke();

      c.fillStyle = wGrad;
      c.beginPath(); c.ellipse(15, -26, 9, 7, -0.15, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(11, -31); c.lineTo(10, -40); c.lineTo(15, -32); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(16, -31); c.lineTo(16, -40); c.lineTo(20, -32); c.closePath(); c.fill(); c.stroke();

      c.shadowColor = eyeGlow; c.shadowBlur = 7;
      c.fillStyle = eyeGlow;
      c.fillRect(17, -28, 3.2, 2.5);
      c.shadowBlur = 0;

      if (isAlpha) {
        c.strokeStyle = 'rgba(255, 77, 77, 0.55)';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(0, -18, 22, 0, Math.PI * 2); c.stroke();
      }
    }
    c.restore();

    const finalC = document.createElement('canvas');
    finalC.width = w; finalC.height = h;
    const fctx = finalC.getContext('2d');
    fctx.filter = 'contrast(1.14) saturate(1.1)';
    fctx.drawImage(off, 0, 0);

    if (bakedCreatureCache.size > 800) bakedCreatureCache.clear();
    bakedCreatureCache.set(key, finalC);
    return finalC;
  }

  // ==========================================
  // 1. Web Audio API 신디사이저 효과음 엔진
  // ==========================================
  const ACHIEVEMENTS = [
    { id: 'kill_10', title: '첫 출정', desc: '야수/적 누적 10마리 토벌 (공격력 +6)', atk: 6, check: () => state.kills >= 10 },
    { id: 'kill_50', title: '백인참', desc: '야수/적 누적 50마리 토벌 (공격력 +14)', atk: 14, check: () => state.kills >= 50 },
    { id: 'boss_1', title: '보스 사냥꾼', desc: '보스 누적 1회 토벌 (회심 +4%)', crit: 0.04, check: () => (player.bossKills || 0) >= 1 },
    { id: 'boss_3', title: '혈풍 정복자', desc: '보스 누적 3회 토벌 (기혈 +120)', hp: 120, check: () => (player.bossKills || 0) >= 3 },
    { id: 'boss_5', title: '만마의 적', desc: '보스 누적 5회 토벌 (공격 +25 · 방어 +8)', atk: 25, def: 8, check: () => (player.bossKills || 0) >= 5 },
    { id: 'enh_5', title: '신병 대장장이', desc: '장비 강화 합계 +5 이상 (회심 +3%)', crit: 0.03, check: () => Object.values(player.slotEnh || {}).reduce((a, b) => a + b, 0) >= 5 },
    { id: 'rich_500', title: '강호 거상', desc: '보유 은화 500 이상 (흡기 +3)', leech: 3, check: () => (player.silver || 0) >= 500 },
    { id: 'reforge_1', title: '신병 각인사', desc: '장비 재련으로 각인 부여 (공격력 +10)', atk: 10, check: () => Object.values(player.equipped || {}).some(it => it && it.affix) },
    { id: 'arena_3', title: '비무대 강자', desc: '천하비무대 3관문 돌파 (기혈 +150 · 회심 +3%)', hp: 150, crit: 0.03, check: () => (player.bestArenaWave || 0) >= 3 },
    { id: 'arena_5', title: '천하비무 제패', desc: '천하비무대 5관문 돌파 (공격 +35 · 방어 +10)', atk: 35, def: 10, check: () => (player.bestArenaWave || 0) >= 5 },
    { id: 'enh_20', title: '명장의 경지', desc: '장비 강화 합계 +20 이상 (공격 +20 · 방어 +10)', atk: 20, def: 10, check: () => Object.values(player.slotEnh || {}).reduce((a, b) => a + b, 0) >= 20 },
    { id: 'reforge_all', title: '칠보 각인 완성', desc: '7개 장착 슬롯 모두 재련 각인 부여 (공격 +28 · 기혈 +200 · 회심 +5%)', atk: 28, hp: 200, crit: 0.05, check: () => ['WEAPON', 'ARMOR', 'RELIC', 'HEADBAND', 'BRACELET', 'RING', 'BOOTS'].every(s => player.equipped?.[s]?.affix) },
    { id: 'arena_10', title: '무림 지존', desc: '천하비무대 10관문 돌파 (공격 +60 · 기혈 +300 · 흡기 +5)', atk: 60, hp: 300, leech: 5, check: () => (player.bestArenaWave || 0) >= 10 }
  ];


  let width = 0, height = 0;
  function resize() { width = canvas.width = window.innerWidth; height = canvas.height = window.innerHeight; }
  window.addEventListener('resize', resize); resize();

  const state = {
    started: false, running: true, invOpen: false, martialOpen: false, settingsOpen: false, zoneOpen: false, npcDialogOpen: false, autoHunt: false, autoHuntMode: 'SKILL', faction: FACTIONS.JEONGPA,
    weaponKind: '검법', martialTab: '검법', invTab: 'BAG',
    time: 0, hitstop: 0, shakeTime: 0, shakeIntensity: 0, kills: 0, combo: 0, comboTimer: 0,
    camera: { x: 0, y: 0 }
  };

  function getNextRealmExp(realmIdx) {
    const tbl = CONFIG.REALM_EXP_TABLE;
    if (Array.isArray(tbl) && tbl.length > 0) {
      return tbl[Math.min(tbl.length - 1, Math.max(0, realmIdx || 0))];
    }
    return 220;
  }

  const player = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, angle: 0.6, radius: 20,
    hp: CONFIG.PLAYER.BASE_MAX_HP, maxHp: CONFIG.PLAYER.BASE_MAX_HP, stamina: CONFIG.PLAYER.MAX_STAMINA, maxStamina: CONFIG.PLAYER.MAX_STAMINA,
    realmIdx: 0, questIdx: 0, exp: 0, nextExp: getNextRealmExp(0), canBreakthrough: false, potions: 3, potionCooldown: 0, meditating: false,
    zoneId: 'FIELD', bossKills: 0, trialIdx: 0,
    arenaWave: 1, bestArenaWave: 0, arenaNextTimer: 0,
    silver: 0, stones: 0,
    warMats: { scrolls: 0, seals: 0, bloodJade: 0 },
    jeongsaCarryMerit: 0,
    jeongsaCooldownUntil: 0,
    slotEnh: { WEAPON: 0, ARMOR: 0, RELIC: 0, HEADBAND: 0, BRACELET: 0, RING: 0, BOOTS: 0 },
    unlockedAch: [],
    claimedEvents: [],
    tutorialStep: 0, tutorialDone: false,
    tutProgress: { movedDist: 0, dash: 0, attack: 0, q: 0, e: 0, f: 0, v: 0, kills: 0 },
    martialId: 'jp_s_0', activeSimbeop: '화산·무당 기초심법', martialStars: {}, martialExp: {}, awakened: false, enlightenmentKills: 0,
    unlockedWeapons: ['검법'], askedSecondWeapon: false, chosenHighMartialId: null,
    comboStep: 0, comboWindow: 0, attackCooldown: 0, swingAnim: 0, swingMax: 0.28, swingDir: 1, walkAnimTime: 0, facingLeft: false,
    skillCastLock: 0, queuedSkill: null,
    dashTimer: 0, dashCooldown: 0, dashAngle: 0, invulnTimer: 0, hitFlash: 0,
    whirlTimer: 0, whirlTickTimer: 0, whirlCooldown: 0, whirlSpinAngle: 0,
    slamCastTimer: 0, slamCooldown: 0, slamTargetX: 0, slamTargetY: 0,
    waveCooldown: 0, domainTimer: 0, domainTickTimer: 0, domainCooldown: 0,
    equipped: { WEAPON: null, ARMOR: null, RELIC: null, HEADBAND: null, BRACELET: null, RING: null, BOOTS: null },
    inventory: [], unseenLootCount: 0
  };

  let enemies = [], lootDrops = [], slashes = [], shockwaves = [], riftCracks = [], projectiles = [], enemyProjectiles = [], groundBursts = [];
  let particles = [], floatingTexts = [], afterimages = [], groundDecals = [], worldProps = [];

  // ==========================================
  // 2. 환경 설정 & 자동 저장/불러오기 (localStorage)
  // ==========================================
  const SETTINGS_KEY = MuStorage.SETTINGS_KEY;
  const SAVE_KEY = MuStorage.SAVE_KEY;
  const SAVE_VERSION = MuStorage.SAVE_VERSION;
  const RARITY_RANK = { NONE: -1, COMMON: 0, RARE: 1, EPIC: 2, LEGEND: 3 };
  const DEFAULT_SETTINGS = {
    sfxVol: 0.85,
    bgmVol: 0.32,
    muted: false,
    graphics: 'high',
    autoPotionHp: 55,
    autoSalvageMaxRarity: 'RARE',
    autoDodge: true
  };
  let userSettings = { ...DEFAULT_SETTINGS };
  let autoSaveTimer = 0;
  let lastSavedAt = 0;

  function loadSettings() {
    userSettings = MuStorage.loadUserSettings(DEFAULT_SETTINGS);
    applySettingsToEngine();
  }

  function saveSettings() {
    MuStorage.saveUserSettings(userSettings);
    applySettingsToEngine();
  }

  function applySettingsToEngine() {
    sound.setVolumes(userSettings.sfxVol, userSettings.bgmVol, userSettings.muted);
    const icon = document.getElementById('soundIcon');
    if (icon) icon.textContent = userSettings.muted ? '🔇' : '🔊';
  }

  function syncSettingsUI() {
    const elMuted = document.getElementById('optMuted');
    const elSfx = document.getElementById('optSfxVol');
    const elSfxVal = document.getElementById('optSfxVal');
    const elBgm = document.getElementById('optBgmVol');
    const elBgmVal = document.getElementById('optBgmVal');
    const elPot = document.getElementById('optAutoPotionHp');
    const elSal = document.getElementById('optAutoSalvageMax');
    const elDodge = document.getElementById('optAutoDodge');
    const elGfx = document.getElementById('optGraphics');
    if (elMuted) elMuted.checked = !!userSettings.muted;
    if (elSfx) elSfx.value = Math.round(userSettings.sfxVol * 100);
    if (elSfxVal) elSfxVal.textContent = `${Math.round(userSettings.sfxVol * 100)}%`;
    if (elBgm) elBgm.value = Math.round(userSettings.bgmVol * 100);
    if (elBgmVal) elBgmVal.textContent = `${Math.round(userSettings.bgmVol * 100)}%`;
    if (elPot) elPot.value = String(userSettings.autoPotionHp);
    if (elSal) elSal.value = userSettings.autoSalvageMaxRarity;
    if (elDodge) elDodge.checked = !!userSettings.autoDodge;
    if (elGfx) elGfx.value = userSettings.graphics;
    updateSaveStatusText();
  }

  function updateSaveStatusText() {
    const el = document.getElementById('optSaveStatus');
    if (!el) return;
    const saved = readRawSave();
    if (!saved) {
      el.textContent = MuStorage.formatSaveStatus(0);
      return;
    }
    const f = FACTIONS[saved.factionKey] || FACTIONS.JEONGPA;
    const realmName = (f.realms && f.realms[saved.player?.realmIdx || 0]) || '삼류';
    el.textContent = `${MuStorage.formatSaveStatus(saved.savedAt || lastSavedAt)} · ${f.name} · ${realmName} · 토벌 ${saved.kills || 0}`;
  }

  function toggleSettingsWindow(force) {
    state.settingsOpen = typeof force === 'boolean' ? force : !state.settingsOpen;
    const win = document.getElementById('settingsWindow');
    if (win) win.style.display = state.settingsOpen ? 'flex' : 'none';
    if (state.settingsOpen) {
      syncSettingsUI();
      sound.playUiClick();
    }
  }

  function getCurrentZone() {
    return ZONES[player.zoneId] || ZONES.FIELD;
  }

  function toggleZoneWindow(force) {
    state.zoneOpen = typeof force === 'boolean' ? force : !state.zoneOpen;
    const win = document.getElementById('zoneWindow');
    if (win) win.style.display = state.zoneOpen ? 'flex' : 'none';
    if (state.zoneOpen) {
      renderZoneModal();
      sound.playUiClick();
    }
  }

  function renderZoneModal() {
    const list = document.getElementById('zoneList');
    if (!list) return;
    list.innerHTML = '';
    for (const z of Object.values(ZONES)) {
      const isCur = z.key === (player.zoneId || 'FIELD');
      const card = document.createElement('div');
      card.className = 'zone-card' + (isCur ? ' current' : '');
      const warn = player.realmIdx < z.recRealm ? ' <span style="color:#ff8787;">(위험)</span>' : '';
      card.innerHTML = `
        <div class="zone-info">
          <div class="zone-name">${z.name}${isCur ? ' · 현재 위치' : ''}</div>
          <div class="zone-meta">권장: ${z.recLabel}${warn} · 보상 x${z.expMult.toFixed(1)}</div>
          <div class="zone-meta" style="color:#a99c80;">${z.desc}</div>
        </div>
        <button type="button" class="zone-btn" ${isCur ? 'disabled' : ''}>${isCur ? '체류 중' : '이동'}</button>
      `;
      const btn = card.querySelector('button');
      if (!isCur) {
        btn.addEventListener('click', () => switchZone(z.key));
      }
      list.appendChild(card);
    }
  }

  function spawnArenaWave(waveNum = 1) {
    player.arenaWave = Math.max(1, waveNum);
    player.arenaNextTimer = 0;
    enemies = [];
    enemyProjectiles = [];
    const scaleMult = 1 + (waveNum - 1) * 0.22;
    const mobPool = waveNum >= 4 ? ['BLOOD_WARRIOR', 'DEMON_GUARD', 'DARK_SHAMAN', 'CROSSBOWMAN'] : ['WOLF', 'CROSSBOWMAN', 'BLOOD_WARRIOR'];
    const mobCount = Math.min(7, 3 + Math.floor(waveNum / 2));
    for (let i = 0; i < mobCount; i++) {
      const tKey = mobPool[i % mobPool.length];
      spawnWildCreature(tKey);
      const e = enemies[enemies.length - 1];
      if (e) {
        const ang = (Math.PI * 2 / mobCount) * i;
        const d = 460 + (i % 2) * 90;
        e.x = Math.cos(ang) * d; e.y = Math.sin(ang) * d;
        e.homeX = e.x; e.homeY = e.y;
        e.hp = e.maxHp = Math.round(e.maxHp * scaleMult);
        e.dmg = Math.round(e.dmg * (1 + (waveNum - 1) * 0.14));
        e.aiState = 'CHASE';
      }
    }
    const bossKey = waveNum % 3 === 0 ? 'SANCTUM_BOSS' : (waveNum % 2 === 0 ? 'CANYON_BOSS' : 'MINI_BOSS');
    spawnWildCreature(bossKey);
    const b = enemies[enemies.length - 1];
    if (b) {
      b.x = 0; b.y = -520; b.homeX = 0; b.homeY = -520;
      b.hp = b.maxHp = Math.round(b.maxHp * scaleMult);
      b.dmg = Math.round(b.dmg * (1 + (waveNum - 1) * 0.15));
      b.name = `[${waveNum}관문] ${b.name}`;
      b.aiState = 'CHASE';
    }
    spawnFloatingText(0, -52, `⚔️ 천하비무대 제 ${waveNum}관문 개시!`, '#ffe066', 20);
    sound.playSlamExplosion();
  }

  function populateZoneEnemies(zoneKey) {
    const z = ZONES[zoneKey] || ZONES.FIELD;
    enemies = [];
    enemyProjectiles = [];
    if (z.isArena) {
      spawnArenaWave(player.arenaWave || 1);
      return;
    }
    const sz = CONFIG.SAFE_ZONE || { x: 0, y: -70, radius: 340 };
    let packIdx = 0;
    const goldenAngle = 2.399963229728653; // ~137.5° evenly distributes packs around 360°
    for (const [tKey, count] of Object.entries(z.spawnCounts)) {
      const spec = WILD_CREATURES[tKey];
      if (spec && spec.isBoss) {
        for (let i = 0; i < count; i++) spawnWildCreature(tKey);
        continue;
      }
      const isStrong = tKey === 'ALPHA_WOLF' || (spec && spec.tier >= 4);
      const minD = Math.max(sz.radius + (isStrong ? 420 : 260), isStrong ? 760 : 600);
      const maxD = CONFIG.ARENA_RADIUS - 220;
      let remaining = count;
      while (remaining > 0) {
        const packSize = Math.min(remaining, Math.random() < 0.5 ? 2 : 3);
        const angle = (packIdx * goldenAngle) + (Math.random() - 0.5) * 0.25;
        packIdx += 1;
        // Area-uniform radius sampling so the wide outer field is populated evenly
        const u = Math.random();
        const dist = Math.sqrt(minD * minD + u * Math.max(10000, maxD * maxD - minD * minD));
        const ax = sz.x + Math.cos(angle) * dist;
        const ay = sz.y + Math.sin(angle) * dist;
        for (let p = 0; p < packSize; p++) {
          const oa = (p / packSize) * Math.PI * 2 + Math.random() * 0.45;
          const od = packSize === 1 ? 0 : (48 + Math.random() * 62);
          let sx = ax + Math.cos(oa) * od;
          let sy = ay + Math.sin(oa) * od;
          const dSafe = Math.hypot(sx - sz.x, sy - sz.y);
          if (dSafe < minD) {
            const pa = Math.atan2(sy - sz.y, sx - sz.x);
            sx = sz.x + Math.cos(pa) * minD;
            sy = sz.y + Math.sin(pa) * minD;
          }
          spawnWildCreature(tKey, sx, sy);
        }
        remaining -= packSize;
      }
    }
  }

  function getZonePortals() {
    const zKey = player.zoneId || 'FIELD';
    if (zKey === 'CANYON') {
      return [
        { targetZone: 'FIELD', x: -185, y: 20, label: '회색안개숲', color: '#69db7c' },
        { targetZone: 'SANCTUM', x: 185, y: 20, label: '만마혈굴 (비경)', color: '#c084fc' }
      ];
    }
    if (zKey === 'SANCTUM') {
      return [
        { targetZone: 'CANYON', x: -185, y: 20, label: '혈풍 협곡', color: '#ffa94d' },
        { targetZone: 'ARENA', x: 185, y: 20, label: '천하비무대 (무한)', color: '#fcc419' }
      ];
    }
    if (zKey === 'ARENA') {
      return [
        { targetZone: 'FIELD', x: -185, y: 20, label: '회색안개숲', color: '#69db7c' },
        { targetZone: 'SANCTUM', x: 185, y: 20, label: '만마혈굴 (비경)', color: '#c084fc' }
      ];
    }
    return [
      { targetZone: 'SANCTUM', x: -185, y: 20, label: '만마혈굴 (비경)', color: '#c084fc' },
      { targetZone: 'CANYON', x: 185, y: 20, label: '혈풍 협곡', color: '#ffa94d' }
    ];
  }

  function getNearestPortal(maxDist = 92) {
    let best = null, bestD = maxDist;
    for (const p of getZonePortals()) {
      const d = Math.hypot(player.x - p.x, player.y - p.y);
      if (d <= bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function checkZoneEventQuests(enteredZoneKey) {
    if (!Array.isArray(player.claimedEvents)) player.claimedEvents = [];
    for (const ev of EVENT_QUESTS) {
      if (ev.targetZone === enteredZoneKey && player.realmIdx >= ev.reqRealm && !player.claimedEvents.includes(ev.id)) {
        player.claimedEvents.push(ev.id);
        player.silver = (player.silver || 0) + ev.rewardSilver;
        player.stones = (player.stones || 0) + ev.rewardStones;
        player.potions += ev.rewardPotions;
        sound.playQuestComplete();
        spawnFloatingText(0, -68, `🎁 ${ev.title} 완료! (🪙${ev.rewardSilver} · 💎${ev.rewardStones} · 단약+${ev.rewardPotions})`, '#ffe066', 17);
        checkAchievements();
      }
    }
  }

  function switchZone(zoneKey) {
    const z = ZONES[zoneKey];
    if (!z) return;
    player.zoneId = z.key;
    player.x = 0;
    player.y = 0;
    player.vx = 0;
    player.vy = 0;
    player.arenaNextTimer = 0;
    lootDrops = [];
    slashes = []; shockwaves = []; riftCracks = []; projectiles = []; groundBursts = []; particles = []; floatingTexts = []; afterimages = []; groundDecals = [];
    generateWorldProps();
    populateZoneEnemies(z.key);
    toggleZoneWindow(false);
    sound.playDash();
    spawnParticles(0, 0, z.key === 'SANCTUM' ? '#c084fc' : (z.key === 'CANYON' ? '#ff922b' : (z.key === 'ARENA' ? '#fcc419' : '#74c0fc')), 22, 240);
    const warn = player.realmIdx < z.recRealm ? ` (권장: ${z.recLabel})` : '';
    spawnFloatingText(0, -40, `🗺️ [${z.name}] 진입!${warn}`, player.realmIdx < z.recRealm ? '#ff8787' : '#ffe066', 19);
    checkZoneEventQuests(z.key);
    updateHUD(true);
    renderMinimap(true);
    saveGame(false);
  }

  function checkTrialProgress() {
    if (!player.tutorialDone || player.questIdx < state.faction.quests.length - 1) return;
    const tIdx = player.trialIdx || 0;
    if (tIdx >= TRIAL_QUESTS.length) return;
    const t = TRIAL_QUESTS[tIdx];
    if ((player.bossKills || 0) >= t.reqBoss && state.kills >= t.reqKills) {
      player.exp += t.rewardExp;
      player.potions += t.rewardPotions;
      player.trialIdx = tIdx + 1;
      sound.playQuestComplete();
      spawnFloatingText(player.x, player.y - 54, `🏆 ${t.title} 달성! (+${t.rewardExp} 수련, 단약 +${t.rewardPotions})`, '#ffe066', 18);
      if (player.exp >= player.nextExp && player.realmIdx < 7 && !player.canBreakthrough) {
        player.canBreakthrough = true;
        const btnB = document.getElementById('btnBreakthrough');
        if (btnB) btnB.style.display = 'block';
      }
      saveGame(false);
    }
  }

  function getAchievementBonuses() {
    const unlocked = new Set(player.unlockedAch || []);
    const b = { atk: 0, def: 0, hp: 0, crit: 0, leech: 0 };
    for (const a of ACHIEVEMENTS) {
      if (!unlocked.has(a.id)) continue;
      if (a.atk) b.atk += a.atk;
      if (a.def) b.def += a.def;
      if (a.hp) b.hp += a.hp;
      if (a.crit) b.crit += a.crit;
      if (a.leech) b.leech += a.leech;
    }
    return b;
  }

  function checkAchievements() {
    if (!Array.isArray(player.unlockedAch)) player.unlockedAch = [];
    let gained = false;
    for (const a of ACHIEVEMENTS) {
      if (!player.unlockedAch.includes(a.id) && a.check()) {
        player.unlockedAch.push(a.id);
        gained = true;
        spawnFloatingText(player.x, player.y - 62, `🏅 업적 달성: [${a.title}]!`, '#ffe066', 17);
      }
    }
    if (gained) {
      sound.playQuestComplete();
      recalcPlayerMaxHp();
      saveGame(false);
    }
  }

  function getEnhCost(slot) {
    return MuEcon.getEnhCost(player.slotEnh, slot);
  }

  function enhanceSlot(slot) {
    const cost = getEnhCost(slot);
    if (cost.lv >= 10) return;
    if ((player.silver || 0) < cost.silver || (player.stones || 0) < cost.stones) {
      spawnFloatingText(player.x, player.y - 30, '은화 또는 강화석이 부족합니다.', '#ff8787', 15);
      return;
    }
    player.silver -= cost.silver;
    player.stones -= cost.stones;
    player.slotEnh[slot] = cost.lv + 1;
    recalcPlayerMaxHp();
    sound.playEquip();
    checkAchievements();
    if (window.MuContent && typeof window.MuContent.onEvent === 'function') window.MuContent.onEvent('ENHANCE');
    const lbl = MuEcon.SLOT_LABELS[slot] || slot;
    spawnFloatingText(player.x, player.y - 34, `⚒️ ${lbl} +${cost.lv + 1} 강화 성공!`, '#fcc419', 18);
    renderInventoryUI();
    updateHUD();
    saveGame(false);
  }

  function buyShopItem(kind) {
    if (kind === 'POTION') {
      if ((player.silver || 0) < 40) return spawnFloatingText(player.x, player.y - 28, '은화가 부족합니다.', '#ff8787', 15);
      player.silver -= 40;
      player.potions += 1;
      sound.playPotion();
      spawnFloatingText(player.x, player.y - 30, '🍶 단약 +1 구매!', '#69db7c', 16);
    } else if (kind === 'STONES') {
      if ((player.silver || 0) < 120) return spawnFloatingText(player.x, player.y - 28, '은화가 부족합니다.', '#ff8787', 15);
      player.silver -= 120;
      player.stones = (player.stones || 0) + 3;
      sound.playLoot(false);
      spawnFloatingText(player.x, player.y - 30, '💎 강화석 +3 구매!', '#74c0fc', 16);
    } else if (kind === 'CHEST') {
      if ((player.silver || 0) < 220) return spawnFloatingText(player.x, player.y - 28, '은화가 부족합니다.', '#ff8787', 15);
      if (player.inventory.length >= 24) return spawnFloatingText(player.x, player.y - 28, '행낭이 가득 찼습니다.', '#ff8787', 15);
      player.silver -= 220;
      const item = generateLootItem(Math.min(5, Math.max(2, player.realmIdx + 1)));
      if (item.rarity.key === 'COMMON') item.rarity = RARITIES.RARE;
      player.inventory.push(item);
      sound.playLoot(true);
      showLootToast(item);
    }
    renderInventoryUI();
    updateHUD();
    saveGame(false);
  }

  function switchInvTab(tab) {
    state.invTab = tab;
    const bagView = document.getElementById('bagTabView');
    const econView = document.getElementById('econTabView');
    const achView = document.getElementById('achTabView');
    const b1 = document.getElementById('tabBtnBag');
    const b2 = document.getElementById('tabBtnEcon');
    const b3 = document.getElementById('tabBtnAch');
    if (bagView) bagView.style.display = tab === 'BAG' ? 'flex' : 'none';
    if (econView) econView.style.display = tab === 'ECON' ? 'flex' : 'none';
    if (achView) achView.style.display = tab === 'ACH' ? 'flex' : 'none';
    if (b1) b1.classList.toggle('active', tab === 'BAG');
    if (b2) b2.classList.toggle('active', tab === 'ECON');
    if (b3) b3.classList.toggle('active', tab === 'ACH');
    sound.playUiClick();
    if (tab === 'ECON') renderEconUI();
    if (tab === 'ACH') renderAchUI();
  }

  function reforgeEquipped(slot) {
    const item = player.equipped?.[slot];
    if (!item) {
      spawnFloatingText(player.x, player.y - 40, '장착된 장비가 없습니다!', '#ff8787', 14);
      return;
    }
    const costSilver = 80;
    const costStones = 1;
    if ((player.silver || 0) < costSilver || (player.stones || 0) < costStones) {
      spawnFloatingText(player.x, player.y - 40, '은화 또는 강화석이 부족합니다!', '#ff8787', 14);
      return;
    }
    player.silver -= costSilver;
    player.stones -= costStones;
    const rolled = MuEcon.rollReforgeAffix(slot);
    item.affix = rolled.affix;
    item.affixText = rolled.affixText;
    recalcPlayerMaxHp();
    sound.playEquip();
    checkAchievements();
    if (window.MuContent && typeof window.MuContent.onEvent === 'function') window.MuContent.onEvent('ENHANCE');
    spawnParticles(player.x, player.y, '#fcc419', 16, 150);
    spawnFloatingText(player.x, player.y - 44, `재련 성공: ${rolled.affixText}`, '#fcc419', 16);
    renderEconUI();
    renderInventoryUI();
    updateHUD(true);
    saveGame(false);
  }

  function renderEconUI() {
    const grid = document.getElementById('econGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const sp of MuEcon.ENH_SPECS) {
      const c = getEnhCost(sp.slot);
      const isMax = c.lv >= 10;
      const canBuy = !isMax && (player.silver || 0) >= c.silver && (player.stones || 0) >= c.stones;
      const card = document.createElement('div');
      card.className = 'econ-card';
      card.innerHTML = `
        <div>
          <div class="econ-title">${sp.label} <span style="color:#fcc419;">+${c.lv}</span></div>
          <div class="econ-desc">${sp.bonus}<br>${isMax ? '최대 강화 달성' : `비용: 🪙${c.silver} · 💎${c.stones}`}</div>
        </div>
        <button type="button" class="econ-btn" ${canBuy ? '' : 'disabled'}>${isMax ? 'MAX' : `+${c.lv + 1} 강화`}</button>
      `;
      card.querySelector('button').addEventListener('click', () => enhanceSlot(sp.slot));
      grid.appendChild(card);
    }
    for (const rf of MuEcon.REFORGE_SPECS) {
      const eq = player.equipped?.[rf.slot];
      const canReforge = !!eq && (player.silver || 0) >= 80 && (player.stones || 0) >= 1;
      const card = document.createElement('div');
      card.className = 'econ-card';
      card.innerHTML = `
        <div>
          <div class="econ-title">${rf.label}</div>
          <div class="econ-desc">${eq ? `${eq.name}${eq.affixText ? ` <span style="color:#fcc419;">[${eq.affixText}]</span>` : ' (각인 없음)'}` : '장착된 장비 없음'}<br>비용: 🪙80 · 💎1</div>
        </div>
        <button type="button" class="econ-btn" ${canReforge ? '' : 'disabled'}>재련</button>
      `;
      card.querySelector('button').addEventListener('click', () => reforgeEquipped(rf.slot));
      grid.appendChild(card);
    }
    for (const sh of MuEcon.SHOP_SPECS) {
      const canBuy = (player.silver || 0) >= sh.cost;
      const card = document.createElement('div');
      card.className = 'econ-card';
      card.innerHTML = `
        <div>
          <div class="econ-title">${sh.title}</div>
          <div class="econ-desc">${sh.desc}<br>가격: 🪙${sh.cost}</div>
        </div>
        <button type="button" class="econ-btn" ${canBuy ? '' : 'disabled'}>구매</button>
      `;
      card.querySelector('button').addEventListener('click', () => buyShopItem(sh.kind));
      grid.appendChild(card);
    }
  }

  function renderAchUI() {
    const grid = document.getElementById('achGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const unlocked = new Set(player.unlockedAch || []);
    for (const a of ACHIEVEMENTS) {
      const ok = unlocked.has(a.id);
      const card = document.createElement('div');
      card.className = 'econ-card' + (ok ? ' unlocked' : '');
      card.innerHTML = `
        <div>
          <div class="econ-title">${ok ? '✅ ' : '🔒 '}${a.title}</div>
          <div class="econ-desc">${a.desc}</div>
        </div>
      `;
      grid.appendChild(card);
    }
  }

  function spawnEnemyProjectile(x, y, angle, speed, dmg, color) {
    enemyProjectiles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 9,
      dmg,
      color: color || '#ff6b6b',
      life: 2.2
    });
  }

  function normalizeItem(it) {
    if (!it || typeof it !== 'object') return null;
    const rKey = (it.rarity && it.rarity.key) || (typeof it.rarity === 'string' ? it.rarity : 'COMMON');
    return { ...it, rarity: RARITIES[rKey] || RARITIES.COMMON };
  }

  function serializeGame() {
    const eq = {};
    for (const slot of ['WEAPON', 'ARMOR', 'RELIC', 'HEADBAND', 'BRACELET', 'RING', 'BOOTS']) {
      eq[slot] = player.equipped[slot] ? normalizeItem(player.equipped[slot]) : null;
    }
    return {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      factionKey: state.faction.key,
      weaponKind: state.weaponKind,
      martialTab: state.martialTab,
      kills: state.kills,
      player: {
        x: Math.round(player.x),
        y: Math.round(player.y),
        hp: Math.round(player.hp),
        stamina: Math.round(player.stamina),
        realmIdx: player.realmIdx,
        questIdx: player.questIdx,
        zoneId: player.zoneId || 'FIELD',
        bossKills: player.bossKills || 0,
        trialIdx: player.trialIdx || 0,
        arenaWave: player.arenaWave || 1,
        bestArenaWave: player.bestArenaWave || 0,
        silver: player.silver || 0,
        stones: player.stones || 0,
        warMats: { scrolls: 0, seals: 0, bloodJade: 0, ...(player.warMats || {}) },
        jeongsaCarryMerit: player.jeongsaCarryMerit || 0,
        jeongsaCooldownUntil: player.jeongsaCooldownUntil || 0,
        slotEnh: { ...(player.slotEnh || {}) },
        unlockedAch: Array.isArray(player.unlockedAch) ? [...player.unlockedAch] : [],
        claimedEvents: Array.isArray(player.claimedEvents) ? [...player.claimedEvents] : [],
        exp: Math.round(player.exp),
        nextExp: Math.round(player.nextExp),
        canBreakthrough: !!player.canBreakthrough,
        potions: player.potions,
        tutorialStep: player.tutorialStep,
        tutorialDone: !!player.tutorialDone,
        tutProgress: { ...player.tutProgress },
        martialId: player.martialId,
        activeSimbeop: player.activeSimbeop,
        martialStars: { ...player.martialStars },
        martialExp: { ...player.martialExp },
        awakened: !!player.awakened,
        enlightenmentKills: player.enlightenmentKills,
        unlockedWeapons: Array.isArray(player.unlockedWeapons) ? [...player.unlockedWeapons] : [state.weaponKind],
        askedSecondWeapon: !!player.askedSecondWeapon,
        chosenHighMartialId: player.chosenHighMartialId || null,
        equipped: eq,
        inventory: (player.inventory || []).map(normalizeItem).filter(Boolean)
      }
    };
  }

  function readRawSave() {
    return MuStorage.readRawSave(FACTIONS);
  }

  function saveGame(showToast = false) {
    if (!state.started) return false;
    const payload = serializeGame();
    if (!MuStorage.writeRawSave(payload)) return false;
    lastSavedAt = payload.savedAt;
    updateSaveStatusText();
    if (showToast) spawnFloatingText(player.x, player.y - 36, '💾 수련 기록 저장 완료', '#a5d8ff', 15);
    return true;
  }

  function clearGameSave() {
    MuStorage.removeRawSave();
    lastSavedAt = 0;
    updateSaveStatusText();
    refreshContinueBanner();
  }

  function refreshContinueBanner() {
    const banner = document.getElementById('continueBanner');
    const meta = document.getElementById('continueMeta');
    if (!banner || !meta) return;
    const saved = readRawSave();
    if (!saved) {
      banner.style.display = 'none';
      return;
    }
    const f = FACTIONS[saved.factionKey] || FACTIONS.JEONGPA;
    const rName = (f.realms && f.realms[saved.player.realmIdx || 0]) || '삼류';
    const wLabel = saved.weaponKind === '도법' ? '도(刀)' : '검(劍)';
    meta.innerHTML = `<strong>${f.name} · ${wLabel}</strong><br>${rName} · 토벌 ${saved.kills || 0}마리 · 행낭 ${(saved.player.inventory || []).length}개`;
    banner.style.display = 'flex';
  }

  function continueFromSave() {
    const saved = readRawSave();
    if (!saved) return;
    sound.init();
    sound.playUiClick();
    state.faction = FACTIONS[saved.factionKey] || FACTIONS.JEONGPA;
    state.weaponKind = saved.weaponKind === '도법' ? '도법' : '검법';
    state.martialTab = saved.martialTab || state.weaponKind;
    state.started = true;
    closeWeaponModal();
    document.getElementById('titleScreen').style.display = 'none';
    document.body.classList.add('in-game');
    resetGame();

    const p = saved.player;
    state.kills = saved.kills || 0;
    player.x = typeof p.x === 'number' ? p.x : 0;
    player.y = typeof p.y === 'number' ? p.y : 0;
    player.realmIdx = p.realmIdx || 0;
    player.questIdx = p.questIdx || 0;
    player.zoneId = (p.zoneId && ZONES[p.zoneId]) ? p.zoneId : 'FIELD';
    player.bossKills = p.bossKills || 0;
    player.trialIdx = p.trialIdx || 0;
    player.arenaWave = Math.max(1, p.arenaWave || 1);
    player.bestArenaWave = p.bestArenaWave || 0;
    player.silver = p.silver || 0;
    player.stones = p.stones || 0;
    player.warMats = { scrolls: 0, seals: 0, bloodJade: 0, ...(p.warMats || {}) };
    player.jeongsaCarryMerit = p.jeongsaCarryMerit || 0;
    player.jeongsaCooldownUntil = p.jeongsaCooldownUntil || 0;
    player.slotEnh = { WEAPON: 0, ARMOR: 0, RELIC: 0, HEADBAND: 0, BRACELET: 0, RING: 0, BOOTS: 0, ...(p.slotEnh || {}) };
    player.unlockedAch = Array.isArray(p.unlockedAch) ? [...p.unlockedAch] : [];
    player.claimedEvents = Array.isArray(p.claimedEvents) ? [...p.claimedEvents] : [];
    const targetNextExp = getNextRealmExp(player.realmIdx);
    player.nextExp = targetNextExp;
    player.exp = Math.max(0, Math.min(targetNextExp, p.exp || 0));
    player.canBreakthrough = !!p.canBreakthrough || (player.realmIdx < 7 && player.exp >= player.nextExp);
    player.potions = typeof p.potions === 'number' ? p.potions : 3;
    player.tutorialStep = p.tutorialStep || 0;
    player.tutorialDone = !!p.tutorialDone;
    player.tutProgress = { movedDist: 0, dash: 0, attack: 0, q: 0, e: 0, f: 0, v: 0, kills: 0, ...(p.tutProgress || {}) };
    player.martialId = p.martialId || player.martialId;
    player.activeSimbeop = p.activeSimbeop || getCurrentSimbeop(player.realmIdx);
    player.martialStars = p.martialStars || player.martialStars;
    player.martialExp = p.martialExp || {};
    player.awakened = !!p.awakened;
    player.enlightenmentKills = p.enlightenmentKills || 0;
    player.unlockedWeapons = Array.isArray(p.unlockedWeapons) ? p.unlockedWeapons : [state.weaponKind];
    player.askedSecondWeapon = !!p.askedSecondWeapon;
    player.chosenHighMartialId = p.chosenHighMartialId || null;

    if (p.equipped) {
      for (const slot of ['WEAPON', 'ARMOR', 'RELIC', 'HEADBAND', 'BRACELET', 'RING', 'BOOTS']) {
        player.equipped[slot] = p.equipped[slot] ? normalizeItem(p.equipped[slot]) : null;
      }
    }
    player.inventory = Array.isArray(p.inventory) ? p.inventory.map(normalizeItem).filter(Boolean) : [];
    recalcPlayerMaxHp();
    player.hp = Math.max(1, Math.min(player.maxHp, typeof p.hp === 'number' ? p.hp : player.maxHp));
    player.stamina = Math.max(0, Math.min(player.maxStamina, typeof p.stamina === 'number' ? p.stamina : player.maxStamina));
    if (player.canBreakthrough) document.getElementById('btnBreakthrough').style.display = 'block';

    generateWorldProps();
    populateZoneEnemies(player.zoneId);
    renderPortrait();
    updateHUD(true);
    renderMinimap(true);
    sound.startBgm(state.faction.key);
    sound.updateBgmFaction(state.faction.key);
    spawnFloatingText(player.x, player.y - 36, `📜 저장된 수련을 이어갑니다 (${state.faction.name})`, state.faction.themeColor, 18);
  }

  window.addEventListener('beforeunload', () => { if (state.started && state.running) saveGame(false); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && state.started && state.running) saveGame(false);
  });

  const tileCache = {};
  function getBakedIsoTile(typeKey) {
    if (spriteAssets.tiles[typeKey]) return spriteAssets.tiles[typeKey];
    if (tileCache[typeKey]) return tileCache[typeKey];
    const tw = 128, th = 64;
    const off = document.createElement('canvas'); off.width = tw; off.height = th;
    const octx = off.getContext('2d');
    octx.beginPath();
    octx.moveTo(tw / 2, 0); octx.lineTo(tw, th / 2);
    octx.lineTo(tw / 2, th); octx.lineTo(0, th / 2);
    octx.closePath(); octx.clip();

    if (typeKey === 'JEONGPA_STONE') {
      octx.fillStyle = '#3a4038'; octx.fillRect(0, 0, tw, th);
      octx.strokeStyle = '#52594f'; octx.lineWidth = 1.5; octx.strokeRect(18, 12, 92, 40);
    } else if (typeKey === 'CHEONMA_BASALT') {
      octx.fillStyle = '#231c1e'; octx.fillRect(0, 0, tw, th);
      octx.strokeStyle = '#8c1d24'; octx.lineWidth = 1.5;
      octx.beginPath(); octx.moveTo(20, 32); octx.lineTo(64, 18); octx.lineTo(105, 36); octx.stroke();
    } else if (typeKey === 'SAPA_GRAVEL') {
      octx.fillStyle = '#332c24'; octx.fillRect(0, 0, tw, th);
    } else {
      octx.fillStyle = typeKey === 'FOREST_DIRT' ? '#363226' : '#263320'; octx.fillRect(0, 0, tw, th);
    }
    octx.drawImage(grainPatternCanvas, 0, 0, tw, th);
    octx.strokeStyle = 'rgba(15, 18, 13, 0.55)'; octx.lineWidth = 1;
    octx.beginPath();
    octx.moveTo(tw / 2, 0); octx.lineTo(tw, th / 2);
    octx.lineTo(tw / 2, th); octx.lineTo(0, th / 2);
    octx.closePath(); octx.stroke();
    tileCache[typeKey] = off;
    return off;
  }

  function generateWorldProps() {
    worldProps = [];
    const isArenaZone = !!getCurrentZone().isArena;
    if (!isArenaZone) {
      // 거점 건물·석조 난간·청동 항아리·동산/바위/수목 복합 배치
      worldProps.push({ kind: 'SANCTUM', x: 0, y: -165, scale: 1.05, colR: 34 });
      worldProps.push({ kind: 'RAILING', x: -64, y: -118, scale: 1.0, colR: 12 });
      worldProps.push({ kind: 'RAILING', x:  64, y: -118, scale: 1.0, colR: 12 });
      worldProps.push({ kind: 'BRAZIER_URN', x: -46, y: -135, scale: 1.0, colR: 12 });
      worldProps.push({ kind: 'BRAZIER_URN', x:  46, y: -135, scale: 1.0, colR: 12 });
      worldProps.push({ kind: 'DUMMY', x: -115, y: -75, scale: 1.0, colR: 16 });
      worldProps.push({ kind: 'DUMMY', x: 115, y: -75, scale: 1.0, colR: 16 });
    } else {
      // 천하비무대 외곽 청동 화롯대 4기 + 진홍 용기(龍旗) 4기 교차 배치 (중앙 전투 구역 완전 개방)
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 / 8) * i + Math.PI / 8;
        const kind = (i % 2 === 0) ? 'BANNER_ARENA' : 'BRAZIER_URN';
        worldProps.push({ kind, x: Math.cos(a) * 620, y: Math.sin(a) * 620, scale: kind === 'BANNER_ARENA' ? 1.0 : 1.15, colR: 14 });
      }
    }

    // 미니보스 고정 출현 구역 주변 랜드마크 (혈투장)
    const mb = CONFIG.MINI_BOSS_SPAWN;
    if (!getCurrentZone().isArena) {
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 4) + (i * Math.PI / 2);
        worldProps.push({ kind: 'ROCK', x: mb.x + Math.cos(a) * 165, y: mb.y + Math.sin(a) * 165, scale: 1.15, colR: 18 });
      }
      worldProps.push({ kind: 'BRAZIER_URN', x: mb.x - 110, y: mb.y - 95, scale: 1.1, colR: 12 });
      worldProps.push({ kind: 'BRAZIER_URN', x: mb.x + 110, y: mb.y - 95, scale: 1.1, colR: 12 });
    }

    const zKey = player.zoneId || 'FIELD';
    const minPropDist = getCurrentZone().isArena ? 760 : 360;
    const kindPool = zKey === 'FIELD'
      ? ['PINE', 'BAMBOO', 'ROCK', 'MOUND', 'RAILING', 'BRAZIER_URN']
      : (zKey === 'CANYON'
          ? ['PINE', 'ROCK', 'MOUND', 'BRAZIER_URN', 'ROCK']
          : ['ROCK', 'MOUND', 'BRAZIER_URN', 'PINE']);
    for (let i = 0; i < 115; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = minPropDist + Math.random() * (CONFIG.ARENA_RADIUS - minPropDist - 80);
      const px = Math.cos(a) * d, py = Math.sin(a) * d;
      if (Math.hypot(px - mb.x, py - mb.y) < 185) continue;
      const kind = kindPool[i % kindPool.length];
      const colR = kind === 'MOUND' ? 28 : (kind === 'ROCK' ? 18 : 14);
      worldProps.push({ kind, x: px, y: py, scale: 0.85 + Math.random() * 0.45, colR });
    }
  }

  let pendingFactionKey = 'JEONGPA';

  window.selectFaction = function(factionKey) {
    sound.init();
    pendingFactionKey = FACTIONS[factionKey] ? factionKey : 'JEONGPA';
    const f = FACTIONS[pendingFactionKey];
    const titleEl = document.getElementById('weaponModalTitle');
    if (titleEl) {
      titleEl.textContent = `${f.name} · 무기 선택`;
      titleEl.style.color = f.themeColor;
    }
    const swordImgEl = document.getElementById('weaponPickSwordImg');
    const bladeImgEl = document.getElementById('weaponPickBladeImg');
    if (swordImgEl) {
      swordImgEl.src = pendingFactionKey === 'CHEONMA'
        ? 'assets/sprites/weapon_sword_cheonma.webp'
        : (pendingFactionKey === 'SAPA' ? 'assets/sprites/weapon_sword_sapa.webp' : 'assets/sprites/weapon_sword_jeongpa.webp');
    }
    if (bladeImgEl) {
      bladeImgEl.src = pendingFactionKey === 'JEONGPA'
        ? 'assets/sprites/weapon_blade_dragon.webp'
        : 'assets/sprites/weapon_blade_dark.webp';
    }
    const modal = document.getElementById('weaponSelectModal');
    if (modal) modal.style.display = 'flex';
  };

  window.closeWeaponModal = function() {
    const modal = document.getElementById('weaponSelectModal');
    if (modal) modal.style.display = 'none';
  };

  window.confirmWeaponAndStart = function(kind) {
    sound.init();
    state.weaponKind = kind === '도법' ? '도법' : '검법';
    state.martialTab = state.weaponKind;
    state.faction = FACTIONS[pendingFactionKey] || FACTIONS.JEONGPA;
    state.started = true;
    closeWeaponModal();
    document.getElementById('titleScreen').style.display = 'none';
    document.body.classList.add('in-game');
    resetGame();
    sound.startBgm(state.faction.key);
    sound.updateBgmFaction(state.faction.key);
    saveGame(false);
    const wLabel = state.weaponKind === '도법' ? '도(刀)' : '검(劍)';
    spawnFloatingText(player.x, player.y - 36, `${state.faction.name} · ${wLabel} 입문 완료!`, state.faction.themeColor, 20);
    openNpcDialog('INTRO');
  };

  function getGuideNpc() {
    return GUIDE_NPCS[state.faction.key] || GUIDE_NPCS.JEONGPA;
  }

  function isTutorialReadyToReport() {
    return !player.tutorialDone && player.tutorialStep === 3 && player.tutProgress.kills >= 3;
  }

  let _npcDialogMode = 'INTRO';

  function openNpcDialog(mode = 'AUTO') {
    const npc = getGuideNpc();
    const fKey = state.faction.key;
    const modal = document.getElementById('npcDialogModal');
    if (!modal) return;

    if (mode === 'AUTO') {
      if (player.tutorialDone) mode = 'POST';
      else if (isTutorialReadyToReport()) mode = 'COMPLETE';
      else mode = 'PROGRESS';
    }
    _npcDialogMode = mode;

    const portImg = document.getElementById('npcPortraitImg');
    if (portImg) {
      const pAsset = spriteAssets.npcPortraits && spriteAssets.npcPortraits[fKey];
      portImg.src = pAsset ? pAsset.src : `assets/sprites/npc_${fKey.toLowerCase()}_portrait.webp`;
    }
    const roleEl = document.getElementById('npcDialogRole');
    if (roleEl) { roleEl.textContent = npc.roleTag; roleEl.style.color = state.faction.themeColor; }
    const nameEl = document.getElementById('npcDialogName');
    if (nameEl) nameEl.textContent = npc.title;
    const wrapEl = document.getElementById('npcPortraitWrap');
    if (wrapEl) wrapEl.style.borderColor = state.faction.themeColor;

    const textEl = document.getElementById('npcDialogText');
    const hintEl = document.getElementById('npcDialogHint');
    const skipBtn = document.getElementById('btnNpcSkip');
    const confirmBtn = document.getElementById('btnNpcConfirm');

    const curQ = TUTORIAL_QUESTS[Math.min(player.tutorialStep, TUTORIAL_QUESTS.length - 1)];

    if (mode === 'INTRO') {
      if (textEl) textEl.textContent = `${npc.intro}\n\n"${npc.stepDialogs[0]}"`;
      if (hintEl) { hintEl.style.display = 'block'; hintEl.textContent = `📜 ${curQ.title} — ${curQ.hint}`; }
      if (skipBtn) skipBtn.style.display = 'inline-block';
      if (confirmBtn) confirmBtn.textContent = '가르침을 받겠습니다';
    } else if (mode === 'PROGRESS') {
      const stepMsg = npc.stepDialogs[player.tutorialStep] || npc.stepDialogs[0];
      if (textEl) textEl.textContent = `"${stepMsg}"`;
      if (hintEl) { hintEl.style.display = 'block'; hintEl.textContent = `📜 ${curQ.title} — ${curQ.hint}`; }
      if (skipBtn) skipBtn.style.display = 'inline-block';
      if (confirmBtn) confirmBtn.textContent = '알겠습니다 (수련 계속)';
    } else if (mode === 'COMPLETE') {
      if (textEl) textEl.textContent = npc.completeText;
      if (hintEl) { hintEl.style.display = 'block'; hintEl.textContent = '🎁 입문 수료 보상: 수련도 +180 · 단약 +2 · [희귀] 문파 입문 신병 지급!'; }
      if (skipBtn) skipBtn.style.display = 'none';
      if (confirmBtn) confirmBtn.textContent = '감사합니다! 강호로 나아가겠습니다';
    } else {
      const curMainQ = state.faction.quests[Math.min(player.questIdx, state.faction.quests.length - 1)];
      if (textEl) textEl.textContent = `현재 경지: ${state.faction.realms[player.realmIdx]}\n"게으름 피우지 말고 정진하거라. 강호의 길은 끝없는 수련에 있느니라."`;
      if (hintEl) { hintEl.style.display = 'block'; hintEl.textContent = `📜 현재 임무: ${curMainQ.title}`; }
      if (skipBtn) skipBtn.style.display = 'none';
      if (confirmBtn) confirmBtn.textContent = '명심하겠습니다';
    }

    state.npcDialogOpen = true;
    Object.keys(keys).forEach(k => { keys[k] = false; });
    mouse.down = false;
    // 퀘스트 수령 및 스승 대화 중 주변에 적이 없도록 안전지대 외곽으로 격리
    for (const e of enemies) {
      const dPlayer = Math.hypot(e.x - player.x, e.y - player.y);
      const dSafe = Math.hypot(e.x - CONFIG.SAFE_ZONE.x, e.y - CONFIG.SAFE_ZONE.y);
      if (dPlayer < 380 || dSafe < CONFIG.SAFE_ZONE.radius) {
        e.x = e.homeX;
        e.y = e.homeY;
        if (Math.hypot(e.x - player.x, e.y - player.y) < 380) {
          const ang = Math.atan2(e.y - player.y, e.x - player.x) || Math.random() * Math.PI * 2;
          e.x = player.x + Math.cos(ang) * 440;
          e.y = player.y + Math.sin(ang) * 440;
        }
        e.vx = 0; e.vy = 0;
        e.aiState = 'IDLE';
      }
    }
    modal.style.display = 'flex';
  }

  function closeNpcDialog(fromConfirm = false) {
    const modal = document.getElementById('npcDialogModal');
    if (modal) modal.style.display = 'none';
    state.npcDialogOpen = false;
    if (fromConfirm && _npcDialogMode === 'COMPLETE' && !player.tutorialDone) {
      completeTutorial(true);
    }
    updateHUD(true);
  }

  function completeTutorial(withReward = true) {
    if (player.tutorialDone) return;
    player.tutorialDone = true;
    if (withReward) {
      player.exp += 180;
      player.potions = Math.min(5, player.potions + 2);
      const fKey = state.faction.key;
      const starterNames = { JEONGPA: '청강장검', SAPA: '흑철쾌도', CHEONMA: '혈마신검' };
      const starterItem = {
        id: 'item_tut_' + Date.now(),
        type: 'WEAPON',
        rarity: RARITIES.RARE,
        icon: '🗡️',
        name: `[희귀] ${starterNames[fKey] || '청강장검'}`,
        atk: 18,
        score: 180,
        statText: '무공 위력 +18 (입문 하사품)',
        bladeColor: '#74c0fc',
        runeColor: state.faction.themeColor
      };
      if (player.inventory.length < 24) {
        player.inventory.push(starterItem);
        player.unseenLootCount += 1;
        if (!player.equipped.WEAPON) {
          player.equipped.WEAPON = starterItem;
          player.inventory.pop();
          player.unseenLootCount = Math.max(0, player.unseenLootCount - 1);
        }
        showLootToast(starterItem);
      }
      sound.playQuestComplete();
      spawnParticles(player.x, player.y, '#ffe066', 24, 240);
      spawnFloatingText(player.x, player.y - 48, '🎉 초보자 입문 수련 완료! (+180 수련도)', '#ffe066', 20);
      if (player.exp >= player.nextExp && player.realmIdx < 7 && !player.canBreakthrough) {
        player.canBreakthrough = true;
        const btnB = document.getElementById('btnBreakthrough');
        if (btnB) btnB.style.display = 'block';
        spawnFloatingText(player.x, player.y - 72, '⚡ 내공 충만! 경지 돌파 가능 (R키)', '#ffe066', 18);
      }
    }
    updateHUD(true);
    saveGame(false);
  }

  function advanceTutorial(action) {
    if (player.tutorialDone) return;
    const p = player.tutProgress;
    const step = player.tutorialStep;

    if (step === 0) {
      if (action === 'MOVE') p.movedDist += 1;
      if (action === 'DASH') p.dash += 1;
      if (p.movedDist >= 1 && p.dash >= 1) {
        player.tutorialStep = 1;
        sound.playLoot(true);
        spawnFloatingText(player.x, player.y - 44, '✅ 입문 ① 완료! 다음: 기본 3연격 (좌클릭/J)', '#74c0fc', 17);
        updateHUD(true);
      }
    } else if (step === 1) {
      if (action === 'ATTACK') {
        p.attack = Math.min(3, p.attack + 1);
        if (p.attack >= 3) {
          player.tutorialStep = 2;
          sound.playLoot(true);
          spawnFloatingText(player.x, player.y - 44, '✅ 입문 ② 완료! 다음: Q · E 무공 시전', '#74c0fc', 17);
        }
        updateHUD(true);
      }
    } else if (step === 2) {
      if (action === 'Q') p.q = Math.min(1, p.q + 1);
      if (action === 'E') p.e = Math.min(1, p.e + 1);
      if (p.q >= 1 && p.e >= 1) {
        player.tutorialStep = 3;
        sound.playLoot(true);
        spawnFloatingText(player.x, player.y - 44, '✅ 입문 ③ 완료! 외곽 야수 3마리 토벌 후 스승 보고!', '#ffe066', 17);
      }
      updateHUD(true);
    } else if (step === 3) {
      if (action === 'KILL') {
        p.kills = Math.min(3, p.kills + 1);
        if (p.kills >= 3) {
          sound.playLoot(true);
          spawnFloatingText(player.x, player.y - 48, '📜 야수 3마리 토벌 완료! 스승에게 돌아가 [G] 보고하세요!', '#ffe066', 18);
        }
        updateHUD(true);
      }
    }
  }

  function interactGuideNpc() {
    if (!state.started || !state.running || state.invOpen || state.martialOpen || state.npcDialogOpen) return;
    const nearPortal = getNearestPortal(96);
    if (nearPortal) {
      switchZone(nearPortal.targetZone);
      return;
    }
    const npc = getGuideNpc();
    const dist = Math.hypot(player.x - npc.x, player.y - npc.y);
    if (dist <= 160) {
      openNpcDialog('AUTO');
    } else {
      spawnFloatingText(player.x, player.y - 30, `${npc.name} 또는 이동 신석에 가까이 다가가세요!`, '#ffe066', 15);
    }
  }

  function getCurrentSimbeop(realmIdx = player.realmIdx) {
    if (realmIdx >= 7) return '자연공 (自然功)';
    if (realmIdx >= 3 && realmIdx === player.realmIdx && player.chosenHighMartialId) {
      return getCurrentMartial().simbeop;
    }
    const arr = SIMBEOP_ROADMAP[state.faction.key] || SIMBEOP_ROADMAP.JEONGPA;
    let res = arr[0].name;
    for (const s of arr) { if (realmIdx >= s.minRealm) res = s.name; }
    return res;
  }

  function getCurrentBobeop(realmIdx = player.realmIdx) {
    const arr = BOBEOP_ROADMAP[state.faction.key] || BOBEOP_ROADMAP.JEONGPA;
    let res = arr[0].name;
    for (const b of arr) { if (realmIdx >= b.minRealm) res = b.name; }
    return res;
  }

  function getCurrentMartial() {
    const list = MARTIAL_ARTS[state.faction.key] || MARTIAL_ARTS.JEONGPA;
    return list.find(m => m.id === player.martialId) || list.find(m => m.kind === state.weaponKind) || list[0];
  }

  function getMartialStar(id = player.martialId) {
    return player.martialStars[id] || 1;
  }

  function isSimbeopMatched() {
    if (player.realmIdx >= 7) return true; // 생사경: 자연공 자동 습득·대체
    const m = getCurrentMartial();
    const r = player.equipped.RELIC;
    if (!r) return false;
    const curSim = getCurrentSimbeop();
    return r.simbeopKey === m.simbeop || r.simbeopKey === curSim || r.name.includes(m.simbeop);
  }

  function isHighestMartial(m = getCurrentMartial()) {
    return (m.reqRealm >= 3 || m.id === player.chosenHighMartialId) && (player.realmIdx >= 6 || m.reqRealm >= 5);
  }

  function isJinMartial(m = getCurrentMartial()) {
    return player.realmIdx >= 6 && (m.reqRealm >= 3 || m.id === player.chosenHighMartialId) && (getMartialStar(m.id) >= 10 || player.awakened);
  }

  function getDisplayMartialName(m = getCurrentMartial()) {
    if (player.realmIdx >= 7) return m.kind === '도법' ? '무형도법 (無形刀法)' : '무형검법 (無形劍法)';
    return isJinMartial(m) ? `진(眞).${m.name}` : m.name;
  }

  function getDisplaySimbeopName(m = getCurrentMartial()) {
    if (player.realmIdx >= 7) return '자연공 (自然功)';
    const sim = getCurrentSimbeop();
    return (player.awakened && player.realmIdx >= 6) ? `진(眞).${sim}` : sim;
  }

  function gainMartialExp(amount) {
    const m = getCurrentMartial();
    const curStar = getMartialStar(m.id);
    if (curStar >= 10) return;
    const prev = player.martialExp[m.id] || 0;
    const req = 20 + curStar * 14;
    const next = prev + amount;
    if (next >= req) {
      player.martialStars[m.id] = curStar + 1;
      player.martialExp[m.id] = next - req;
      sound.playLoot(curStar + 1 === 10);
      spawnFloatingText(player.x, player.y - 52, `⚔️ ${m.name} ${curStar + 1}성 달성!`, '#74c0fc', 17);
      if (curStar + 1 >= 10 && player.realmIdx >= 6 && (m.reqRealm >= 3 || m.id === player.chosenHighMartialId)) {
        player.awakened = true;
        spawnFloatingText(player.x, player.y - 72, `✨ 진(眞).${m.name} 각성!`, '#ffe066', 20);
      }
    } else {
      player.martialExp[m.id] = next;
    }
  }

  function selectMartialArt(id) {
    const list = MARTIAL_ARTS[state.faction.key] || MARTIAL_ARTS.JEONGPA;
    const target = list.find(m => m.id === id);
    const isHigh = target && target.reqRealm >= 3;
    const realmOk = target && (isHigh ? player.realmIdx >= 3 : player.realmIdx >= target.reqRealm);
    if (!target || !realmOk || !player.unlockedWeapons.includes(target.kind)) return;
    if (player.chosenHighMartialId && isHigh && target.id !== player.chosenHighMartialId) return;
    player.martialId = target.id;
    state.weaponKind = target.kind;
    state.martialTab = target.kind;
    if (isHigh && player.realmIdx >= 3 && !player.chosenHighMartialId) player.chosenHighMartialId = target.id;
    player.activeSimbeop = getDisplaySimbeopName(target);
    if (!player.martialStars[target.id]) player.martialStars[target.id] = 1;
    recalcPlayerMaxHp();
    sound.playLoot(isHigh);
    spawnFloatingText(player.x, player.y - 38, `⚔️ ${getDisplayMartialName(target)} · ${getDisplaySimbeopName(target)} 운용!`, '#ffe066', 18);
    renderMartialUI();
    updateHUD(true);
  }

  function renderMartialUI() {
    const m = getCurrentMartial();
    const star = getMartialStar(m.id);
    const matched = isSimbeopMatched();
    const curSim = getDisplaySimbeopName(m);
    const curBo = getCurrentBobeop();
    const feat = REALM_UNLOCK_FEATURES[player.realmIdx] || REALM_UNLOCK_FEATURES[0];
    const sBar = document.getElementById('martialStatusBar');
    if (sBar) {
      const enlText = player.realmIdx >= 7
        ? ' | <b style="color:#b2f2bb;">🌿 생사경 · 자연공 일체</b>'
        : (isJinMartial(m) ? ' | <b style="color:#ffe066;">✨ 진(眞) 각성 완료</b>' : '');
      sBar.innerHTML = `
        <div>운용 무공: <b style="color:#ffe066;">${getDisplayMartialName(m)}</b> (${m.kind} · ${star}성/10성) · 심법: <b style="color:#a5f3fc;">${curSim}</b> · 보법: <b style="color:#8ce99a;">${curBo}</b>${enlText}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:4px;">
          <span style="font-size:11px;color:#d0c4a8;">🔓 경지 효과: ${feat}</span>
          <span class="syn-badge ${matched ? 'syn-on' : 'syn-off'}">${player.realmIdx >= 7 ? '🌿 자연공 일체 (자동 습득 완료)' : (matched ? `✨ ${curSim} 일체 시너지 (위력 +25%)` : `필수 심법 비급: ${m.simbeop}`)}</span>
        </div>
      `;
    }
    const grid = document.getElementById('martialGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const tabs = document.createElement('div');
    tabs.className = 'martial-tabs';
    tabs.style.gridColumn = '1 / -1';
    for (const k of ['검법', '도법']) {
      const hasWeapon = player.unlockedWeapons.includes(k);
      const tb = document.createElement('button');
      tb.className = `mt-tab${state.martialTab === k ? ' active' : ''}`;
      tb.disabled = !hasWeapon;
      tb.textContent = hasWeapon
        ? (k === '검법' ? '⚔️ 검법 (劍)' : '🪓 도법 (刀)')
        : (k === '검법' ? '🔒 검법 (선택 불가)' : '🔒 도법 (선택 불가)');
      if (hasWeapon) tb.addEventListener('click', () => { state.martialTab = k; renderMartialUI(); });
      tabs.appendChild(tb);
    }
    grid.appendChild(tabs);

    const list = (MARTIAL_ARTS[state.faction.key] || MARTIAL_ARTS.JEONGPA).filter(item => item.kind === state.martialTab);
    const basicList = list.filter(item => item.reqRealm <= 2);
    const highList = list.filter(item => item.reqRealm >= 3);

    const renderSectionCards = (items, isHighSection) => {
      for (const item of items) {
        const hasWeapon = player.unlockedWeapons.includes(item.kind);
        const lockedOtherHigh = Boolean(player.chosenHighMartialId && isHighSection && item.id !== player.chosenHighMartialId);
        const realmUnlocked = isHighSection ? player.realmIdx >= 3 : player.realmIdx >= item.reqRealm;
        const unlocked = hasWeapon && realmUnlocked && !lockedOtherHigh;
        const isCur = item.id === m.id;
        const iStar = getMartialStar(item.id);
        const isAwk = isJinMartial(item);
        const card = document.createElement('div');
        card.className = `martial-card${isCur ? ' active' : ''}${isAwk ? ' awakened' : ''}`;
        const dName = (player.realmIdx >= 7 && isCur) ? getDisplayMartialName(item) : (isAwk ? `진(眞).${item.name}` : item.name);
        const reqName = state.faction.realms[item.reqRealm] || '초입';
        const iconKey = item.iconId || item.id;
        const tagText = isHighSection ? `${item.kind} · 상승 무공` : `${item.kind} · ${item.tier}`;
        const metaText = isHighSection
          ? `심법: ${item.simbeop} · ${iStar}/10성 · 생사경까지 수련 가능`
          : `해금: ${reqName} · 심법: ${item.simbeop} · ${iStar}/10성`;
        const btnText = !hasWeapon
          ? '🔒 미선택 무기'
          : (lockedOtherHigh
            ? '🔒 타 상승 무공 불가'
            : (!unlocked
              ? (isHighSection ? '🔒 절정 돌파 시 선택' : `🔒 ${reqName} 해금`)
              : (isCur ? '✓ 현재 운용 중' : '이 무공 수련하기')));
        card.innerHTML = `
          <div>
            <div class="mc-head">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                <img class="mc-icon" src="assets/sprites/icon_${iconKey}.webp" alt="${dName}">
                <span class="mc-title">${dName}</span>
              </div>
              <span class="mc-tag">${tagText}</span>
            </div>
            <div class="mc-meta" style="margin:6px 0 4px;">${metaText}</div>
            <div class="mc-desc">${item.desc}</div>
          </div>
          <button class="mc-btn" ${(!unlocked || isCur) ? 'disabled' : ''}>${btnText}</button>
        `;
        const btn = card.querySelector('.mc-btn');
        if (unlocked && !isCur) btn.addEventListener('click', () => selectMartialArt(item.id));
        grid.appendChild(card);
      }
    };

    const basicHead = document.createElement('div');
    basicHead.className = 'martial-section-head';
    basicHead.textContent = '⚔️ 기초 무공 (삼류 · 이류 · 일류)';
    grid.appendChild(basicHead);
    renderSectionCards(basicList, false);

    const highHead = document.createElement('div');
    highHead.className = 'martial-section-head high';
    highHead.textContent = '✨ 상승 무공 (절정 돌파 시 1종 선택 · 모두 생사경까지 수련)';
    grid.appendChild(highHead);
    renderSectionCards(highList, true);
  }

  function toggleMartialWindow(force) {
    state.martialOpen = typeof force === 'boolean' ? force : !state.martialOpen;
    if (state.martialOpen && state.invOpen) toggleInventory(false);
    if (!player.unlockedWeapons.includes(state.martialTab)) state.martialTab = state.weaponKind;
    const win = document.getElementById('martialWindow');
    if (win) win.style.display = state.martialOpen ? 'flex' : 'none';
    if (state.martialOpen) renderMartialUI();
  }

  function has10StarBasicMartial() {
    const list = MARTIAL_ARTS[state.faction.key] || MARTIAL_ARTS.JEONGPA;
    return list.some(x => player.unlockedWeapons.includes(x.kind) && x.reqRealm <= 2 && getMartialStar(x.id) >= 10);
  }

  function renderJeoljeongHighMartialStep() {
    const modal = document.getElementById('jeoljeongModal');
    const title = document.getElementById('jjModalTitle');
    const desc = document.getElementById('jjModalDesc');
    const body = document.getElementById('jjModalBody');
    const list = (MARTIAL_ARTS[state.faction.key] || MARTIAL_ARTS.JEONGPA)
      .filter(m => m.kind === state.weaponKind && m.reqRealm >= 3);

    title.textContent = `⚡ 절정(絕頂) 돌파 · ${state.weaponKind} 상승 무공 선택`;
    desc.textContent = '선택한 상승 무공은 모두 생사경까지 오를 수 있습니다. 무공의 묘리와 특장을 살펴 1종을 선택하십시오.';
    const grid = document.createElement('div');
    grid.className = 'jj-high-grid';
    for (const item of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'jj-card';
      btn.innerHTML = `
        <div class="jj-card-title">${item.name}</div>
        <div class="jj-card-meta">${item.kind} · 상승 무공 · 심법: ${item.simbeop}</div>
        <div class="jj-card-desc">${item.desc}</div>
      `;
      btn.addEventListener('click', () => {
        if (modal) modal.style.display = 'none';
        state.jeoljeongOpen = false;
        completeJeoljeongBreakthrough(item.id);
      });
      grid.appendChild(btn);
    }
    body.innerHTML = '';
    body.appendChild(grid);
  }

  function openJeoljeongModal() {
    state.jeoljeongOpen = true;
    const modal = document.getElementById('jeoljeongModal');
    const title = document.getElementById('jjModalTitle');
    const desc = document.getElementById('jjModalDesc');
    const body = document.getElementById('jjModalBody');
    if (!modal || !body) return;

    if (!player.askedSecondWeapon) {
      const curW = state.weaponKind;
      const otherW = curW === '검법' ? '도법' : '검법';
      const otherLabel = otherW === '검법' ? '검 (劍)' : '도 (刀)';
      const curLabel = curW === '검법' ? '검 (劍)' : '도 (刀)';
      title.textContent = '⚡ 절정(絕頂) 돌파 · 무기 최종 선택 (1회)';
      desc.textContent = `기초무공 10성을 달성했습니다! ${otherLabel}(으)로 완전히 전향하시겠습니까? (선택 후 되돌릴 수 없습니다)`;
      body.innerHTML = `
        <div class="weapon-modal-grid">
          <button type="button" class="weapon-choice-card" id="jjSwitchOther">
            <span class="weapon-choice-icon">${otherW === '검법' ? '⚔️' : '🪓'}</span>
            <span class="weapon-choice-name">${otherLabel}(으)로 전향</span>
          </button>
          <button type="button" class="weapon-choice-card" id="jjKeepCurrent">
            <span class="weapon-choice-icon">${curW === '검법' ? '⚔️' : '🪓'}</span>
            <span class="weapon-choice-name">${curLabel} 유지</span>
          </button>
        </div>
      `;
      document.getElementById('jjSwitchOther').addEventListener('click', () => {
        player.askedSecondWeapon = true;
        state.weaponKind = otherW;
        state.martialTab = otherW;
        player.unlockedWeapons = [otherW]; // 아예 선택한 무기로 영구 전환 (왕래 불가)
        renderJeoljeongHighMartialStep();
      });
      document.getElementById('jjKeepCurrent').addEventListener('click', () => {
        player.askedSecondWeapon = true;
        player.unlockedWeapons = [curW];
        renderJeoljeongHighMartialStep();
      });
    } else {
      renderJeoljeongHighMartialStep();
    }
    modal.style.display = 'flex';
  }

  function completeJeoljeongBreakthrough(chosenArtId) {
    player.canBreakthrough = false;
    player.realmIdx = 3;
    player.exp = 0;
    player.nextExp = getNextRealmExp(player.realmIdx);
    player.chosenHighMartialId = chosenArtId;
    player.martialId = chosenArtId;
    const list = MARTIAL_ARTS[state.faction.key] || MARTIAL_ARTS.JEONGPA;
    const chosenArt = list.find(x => x.id === chosenArtId);
    if (chosenArt) {
      state.weaponKind = chosenArt.kind;
      state.martialTab = chosenArt.kind;
      player.unlockedWeapons = [chosenArt.kind];
    }
    if (!player.martialStars[chosenArtId]) player.martialStars[chosenArtId] = 1;
    player.activeSimbeop = getDisplaySimbeopName();
    recalcPlayerMaxHp(); player.hp = player.maxHp; player.stamina = player.maxStamina;
    sound.playBreakthrough(); triggerShake(16, 0.35);
    shockwaves.push({ x: player.x, y: player.y, maxR: 240, life: 0.5, maxLife: 0.5, color: '#74c0fc' });
    spawnParticles(player.x, player.y, '#74c0fc', 36, 320);
    const m = getCurrentMartial();
    spawnFloatingText(player.x, player.y - 44, `⚡ 절정 돌파! [${m.name}] 선택 완료!`, '#74c0fc', 20);
    document.getElementById('btnBreakthrough').style.display = 'none';
    if (state.invOpen) renderInventoryUI();
    if (state.martialOpen) renderMartialUI();
    updateHUD(true);
  }

  function triggerBreakthrough() {
    if (!player.canBreakthrough || player.realmIdx >= 7) return;
    if (player.realmIdx === 2) {
      if (!has10StarBasicMartial()) {
        const curM = getCurrentMartial();
        spawnFloatingText(player.x, player.y - 38, `⚠️ 기초무공 10성 필요! (${curM.name} ${getMartialStar(curM.id)}/10성)`, '#ffa94d', 16);
        return;
      }
      openJeoljeongModal();
      return;
    }

    if (player.realmIdx >= 3 && player.realmIdx < 7) {
      const curM = getCurrentMartial();
      if (!isSimbeopMatched()) {
        spawnFloatingText(player.x, player.y - 38, `⚠️ 일치하는 심법 비급(${curM.simbeop}) 장착 필요!`, '#ffa94d', 16);
        return;
      }
    }

    player.canBreakthrough = false; player.realmIdx += 1; player.exp = 0;
    player.nextExp = getNextRealmExp(player.realmIdx);

    const list = MARTIAL_ARTS[state.faction.key] || MARTIAL_ARTS.JEONGPA;
    const curKind = getCurrentMartial().kind;

    if (player.realmIdx < 3) {
      // 삼류~일류: 경지에 맞는 기초무공 자동 갱신
      const nextArt = list.find(item => item.kind === curKind && item.reqRealm === player.realmIdx);
      if (nextArt) {
        player.martialId = nextArt.id;
        if (!player.martialStars[nextArt.id]) player.martialStars[nextArt.id] = 1;
      }
    } else if (player.realmIdx <= 5) {
      // 초절정(4)~화경/극마(5): 절정 때 선택한 상승 무공 유지
      if (player.chosenHighMartialId) player.martialId = player.chosenHighMartialId;
    } else if (player.realmIdx >= 6) {
      // 현경/탈마(6) 이상: 상승 무공 10성 달성 시 진(眞) 각성, 생사경(7)은 자연공·무형무공 자동 습득
      if (player.chosenHighMartialId) player.martialId = player.chosenHighMartialId;
      if (getMartialStar(player.martialId) >= 10 || player.realmIdx >= 7) player.awakened = true;
    }
    player.activeSimbeop = getDisplaySimbeopName();

    const m = getCurrentMartial();
    recalcPlayerMaxHp(); player.hp = player.maxHp; player.stamina = player.maxStamina;
    sound.playBreakthrough(); triggerShake(player.awakened ? 20 : 14, 0.35);
    shockwaves.push({ x: player.x, y: player.y, maxR: player.awakened ? 320 : 220, life: 0.5, maxLife: 0.5, color: '#ffe066' });
    spawnParticles(player.x, player.y, '#ffe066', player.awakened ? 48 : 32, 340);
    const feat = REALM_UNLOCK_FEATURES[player.realmIdx] || '';
    const btText = player.realmIdx >= 7
      ? `🌿 생사경 돌파! [자연공] 자동 습득 · ${getDisplayMartialName(m)} 개화!`
      : `⚡ 경지 돌파! [${state.faction.realms[player.realmIdx]}] · ${getDisplayMartialName(m)}!`;
    spawnFloatingText(player.x, player.y - 44, btText, player.realmIdx >= 7 ? '#b2f2bb' : '#ffe066', 20);
    if (feat) spawnFloatingText(player.x, player.y - 22, `🔓 ${feat}`, '#a5f3fc', 14);
    document.getElementById('btnBreakthrough').style.display = 'none';
    if (state.invOpen) renderInventoryUI();
    if (state.martialOpen) renderMartialUI();
    updateHUD(true);
  }
  document.getElementById('btnBreakthrough').addEventListener('click', triggerBreakthrough);

  function getGearStats() {
    const f = state.faction;
    const { WEAPON: w, ARMOR: a, RELIC: r, HEADBAND: hb, BRACELET: br, RING: rg, BOOTS: bt } = player.equipped;
    const isGrandmaster = player.realmIdx >= 4;
    const m = getCurrentMartial();
    const mStar = getMartialStar(m.id);
    const synMult = isSimbeopMatched() ? 1.25 : 1.0;
    const awkMult = player.realmIdx >= 7 ? 1.55 : (player.realmIdx >= 6 ? 1.35 : 1.0); // 현경(어검)·생사경(초목개병) 절학화
    const enh = player.slotEnh || {};
    const enhW = enh.WEAPON || 0, enhA = enh.ARMOR || 0, enhR = enh.RELIC || 0;
    const enhHB = enh.HEADBAND || 0, enhBR = enh.BRACELET || 0, enhRG = enh.RING || 0, enhBT = enh.BOOTS || 0;
    const ach = getAchievementBonuses();
    const codexB = (window.MuContent && typeof window.MuContent.getBonusStats === 'function') ? window.MuContent.getBonusStats() : { atk: 0, hp: 0, crit: 0 };
    const afSum = MuEcon.calcAffixBonusSum([w, a, r, hb, br, rg, bt]);
    const baseAtk = (w ? w.atk : 0) + (r ? (r.atk || 0) : 0) + (br ? (br.atk || 0) : 0) + afSum.atk + player.realmIdx * 9 + mStar * 3 + enhW * 8 + enhR * 4 + enhBR * 3 + ach.atk + (codexB.atk || 0);
    const factionAtkMult = f.key === 'CHEONMA' ? 1.10 : 1.0;
    const factionDefBonus = f.key === 'JEONGPA' ? (4 + player.realmIdx) : 0;
    const factionCritBonus = f.key === 'SAPA' ? 0.06 : 0;
    const weaponCritBonus = m.kind === '검법' ? 0.05 : 0;
    const cdMult = m.kind === '검법' ? 0.88 : 1.0;
    const staminaRegenMult = f.key === 'JEONGPA' ? 1.20 : 1.0;
    return {
      bonusAtk: Math.round(baseAtk * m.atkMult * synMult * awkMult * factionAtkMult),
      bonusHp: (a ? a.hp : 0) + (hb ? (hb.hp || 0) : 0) + afSum.hp + player.realmIdx * 36 + (player.awakened ? 180 : 0) + enhA * 28 + enhHB * 18 + ach.hp + (codexB.hp || 0),
      bonusMp: (hb ? (hb.mp || 0) : 0) + afSum.mp + player.realmIdx * 8 + enhHB * 6 + (isSimbeopMatched() ? 20 : 0),
      defense: (a ? a.def : 0) + (br ? (br.def || 0) : 0) + (bt ? (bt.def || 0) : 0) + afSum.def + player.realmIdx * 3 + factionDefBonus + enhA * 3 + enhBR * 2 + enhBT * 2 + ach.def,
      critChance: 0.22 + factionCritBonus + weaponCritBonus + (r ? r.crit : 0) + (hb ? (hb.crit || 0) : 0) + (rg ? (rg.crit || 0) : 0) + afSum.crit + player.realmIdx * 0.025 + (player.awakened ? 0.10 : 0) + enhR * 0.008 + enhRG * 0.007 + ach.crit + (codexB.crit || 0),
      leechHp: 4 + (r ? r.leech : 0) + (rg ? (rg.leech || 0) : 0) + Math.round(afSum.leech * 100) + Math.floor(enhRG * 0.5) + (f.key === 'SAPA' && m.kind === '도법' ? 3 : 0) + ach.leech,
      cdMult,
      staminaRegenMult,
      moveSpeedBonus: Math.round(((bt ? (bt.speed || 0) : 0) + afSum.speed + enhBT * 4 + (player.realmIdx >= 2 ? 28 : 0) + (player.realmIdx >= 6 ? 34 : 0)) * 0.7), // 3단계 수상비, 7단계 어검비행
      bladeColor: w ? w.bladeColor : f.bladeColor,
      runeColor: (player.awakened && m.trueColor) ? m.trueColor : (w ? w.runeColor : f.runeColor),
      armorColor: a ? a.armorColor : (isGrandmaster ? '#7a1c1c' : f.robeColor),
      trimColor: isGrandmaster ? '#fcc419' : f.trimColor,
      isGrandmaster
    };
  }

  function recalcPlayerMaxHp() {
    const gear = getGearStats();
    const prevMax = player.maxHp;
    player.maxHp = CONFIG.PLAYER.BASE_MAX_HP + gear.bonusHp;
    if (player.maxHp > prevMax) player.hp += (player.maxHp - prevMax);
    player.hp = Math.min(player.maxHp, player.hp);
    player.maxStamina = CONFIG.PLAYER.MAX_STAMINA + gear.bonusMp;
    player.stamina = Math.min(player.maxStamina, player.stamina);
  }

  function getMartialTier() {
    const r = player.equipped.RELIC;
    const rTier = r ? (r.rarity.key === 'LEGEND' ? 3 : r.rarity.key === 'EPIC' ? 2 : r.rarity.key === 'RARE' ? 1 : 0) : 0;
    const realmTier = player.realmIdx >= 5 ? 3 : (player.realmIdx >= 3 ? 2 : (player.realmIdx >= 1 ? 1 : 0));
    return Math.max(rTier, realmTier);
  }

  function getRealmVfxLevel() {
    const idx = player.realmIdx;
    // 삼류·이류·일류(0~2): 검기 미발현 (절제된 물리/강풍 이펙트)
    if (idx <= 0) return { tier: 0, qiStage: 'NONE',   scale: 0.62, alpha: 0.48, sat: 0.35, glow: 0, pCount: 0,  powerMult: 0.68, qiColor: '#dee2e6' };
    if (idx === 1) return { tier: 1, qiStage: 'WIND',   scale: 0.74, alpha: 0.62, sat: 0.50, glow: 0, pCount: 2,  powerMult: 0.78, qiColor: '#e9ecef' };
    if (idx === 2) return { tier: 2, qiStage: 'STEEL',  scale: 0.85, alpha: 0.76, sat: 0.65, glow: 0, pCount: 3,  powerMult: 0.88, qiColor: '#f1f3f5' };
    // 절정(3): 푸르스름한 검기가 무기에 맺히는 정도
    if (idx === 3) return { tier: 3, qiStage: 'TINGE',  scale: 0.96, alpha: 0.88, sat: 0.90, glow: 4, pCount: 5,  powerMult: 1.02, qiColor: '#74c0fc' };
    // 초절정(4): 완벽한 푸른 검기
    if (idx === 4) return { tier: 4, qiStage: 'BLUE',   scale: 1.10, alpha: 0.96, sat: 1.10, glow: 8, pCount: 8,  powerMult: 1.18, qiColor: '#22d3ee' };
    // 화경/극마(5): 검강
    if (idx === 5) return { tier: 5, qiStage: 'GANG',   scale: 1.24, alpha: 1.00, sat: 1.20, glow: 12, pCount: 11, powerMult: 1.35, qiColor: '#ffd43b' };
    // 현경/탈마(6): 어검술 & 어검 비행
    if (idx === 6) return { tier: 6, qiStage: 'EOGEOM', scale: 1.34, alpha: 1.00, sat: 1.25, glow: 14, pCount: 14, powerMult: 1.55, qiColor: '#a5f3fc' };
    // 생사경(7): 나뭇가지 무기화 (초목개병)
    return               { tier: 7, qiStage: 'TWIG',   scale: 1.44, alpha: 1.00, sat: 1.30, glow: 16, pCount: 16, powerMult: 1.80, qiColor: '#b2f2bb' };
  }

  function getActiveSkillName(idx) {
    const m = getCurrentMartial();
    if (idx === 0) return getDisplayMartialName(m);
    const baseName = (m.skills && m.skills[idx - 1]) ? m.skills[idx - 1] : state.faction.skills[idx];
    return (player.awakened && isHighestMartial(m)) ? `진(眞).${baseName}` : baseName;
  }

  function getItemReqRealm(item) {
    if (!item) return 0;
    if (typeof item.reqRealm === 'number') return item.reqRealm;
    const rk = (item.rarity && item.rarity.key) || 'COMMON';
    return rk === 'LEGEND' ? 5 : (rk === 'EPIC' ? 3 : (rk === 'RARE' ? 1 : 0));
  }

  function getRealmShortLabel(realmIdx) {
    const realms = (state.faction && state.faction.realms) || ['삼류', '이류', '일류', '절정', '초절정', '화경', '현경', '생사경'];
    const full = realms[Math.min(realms.length - 1, Math.max(0, realmIdx))] || '삼류';
    return full.split('(')[0].split('·')[0].trim();
  }

  function generateLootItem(creatureTier, isBoss = false, opts = null) {
    const r = Math.random();
    let rarity = RARITIES.COMMON;
    if (isBoss) {
      // 보스 보상: 최소 중급 보장, 상급·절세 확률 대폭 상향
      rarity = r < 0.45 ? RARITIES.RARE : (r < 0.85 ? RARITIES.EPIC : RARITIES.LEGEND);
    } else if (creatureTier <= 1) {
      // 일반(Tier 1): 대부분 노멀(하급)
      rarity = r < 0.92 ? RARITIES.COMMON : RARITIES.RARE;
    } else if (creatureTier === 2) {
      rarity = r < 0.82 ? RARITIES.COMMON : (r < 0.98 ? RARITIES.RARE : RARITIES.EPIC);
    } else if (creatureTier === 3) {
      rarity = r < 0.72 ? RARITIES.COMMON : (r < 0.95 ? RARITIES.RARE : (r < 0.995 ? RARITIES.EPIC : RARITIES.LEGEND));
    } else {
      // 정예(Tier 4+): 노멀 위주 유지, 상급·절세 희귀화
      rarity = r < 0.58 ? RARITIES.COMMON : (r < 0.88 ? RARITIES.RARE : (r < 0.98 ? RARITIES.EPIC : RARITIES.LEGEND));
    }
    if (opts && opts.minRar) {
      const rarList = [RARITIES.COMMON, RARITIES.RARE, RARITIES.EPIC, RARITIES.LEGEND];
      const curIdx = rarList.indexOf(rarity);
      const minIdx = Math.max(0, Math.min(3, opts.minRar - 1));
      if (curIdx < minIdx) rarity = rarList[minIdx];
    }
    const reqRealm = rarity.key === 'LEGEND' ? 5 : (rarity.key === 'EPIC' ? 3 : (rarity.key === 'RARE' ? 1 : 0));
    const types = ['WEAPON', 'ARMOR', 'RELIC', 'HEADBAND', 'BRACELET', 'RING', 'BOOTS'];
    const type = (opts && opts.slot && types.includes(opts.slot)) ? opts.slot : types[Math.floor(Math.random() * types.length)];
    const powerScale = rarity.mult * (1 + player.realmIdx * 0.24);
    const id = 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const fKey = state.faction.key;
    const weaponNames = { JEONGPA: ['청강장검', '태극보검', '자하신검', '천하제일검'], SAPA: ['흑철쾌도', '혈영마도', '패왕참마도', '멸세흑룡도'], CHEONMA: ['혈마철검', '천마신검', '극마혈검', '천마대성검'] };
    const rIdx = rarity.key === 'COMMON' ? 0 : rarity.key === 'RARE' ? 1 : rarity.key === 'EPIC' ? 2 : 3;

    if (type === 'WEAPON') {
      const atk = Math.round((8 + Math.random() * 5) * powerScale);
      const bladeColors = { COMMON: '#dee2e6', RARE: '#74c0fc', EPIC: '#e599f7', LEGEND: '#ffe066' };
      const runeColors = { COMMON: '#fcc419', RARE: '#1c7ed6', EPIC: '#ae3ec9', LEGEND: '#ff4d4d' };
      return { id, type, rarity, reqRealm, icon: '🗡️', name: `[${rarity.label}] ${weaponNames[fKey][rIdx]}`, atk, score: atk * 10, statText: `무공 위력 +${atk}`, bladeColor: bladeColors[rarity.key], runeColor: runeColors[rarity.key] };
    } else if (type === 'ARMOR') {
      const hp = Math.round((25 + Math.random() * 15) * powerScale);
      const def = Math.round((3 + Math.random() * 3) * powerScale);
      const armorColors = { COMMON: '#4a5568', RARE: '#2b5876', EPIC: '#5a3269', LEGEND: '#8c2d19' };
      return { id, type, rarity, reqRealm, icon: '🥋', name: `[${rarity.label}] ${['수련 무복', '철편 호신갑', '금사 비단전포', '천하무적 신갑'][rIdx]}`, hp, def, score: hp * 2 + def * 12, statText: `기혈 +${hp} · 호신 +${def}`, armorColor: armorColors[rarity.key] };
    } else if (type === 'RELIC') {
      const mList = MARTIAL_ARTS[fKey] || MARTIAL_ARTS.JEONGPA;
      const highList = mList.filter(x => x.reqRealm >= 3 && x.kind === state.weaponKind);
      const basicList = mList.filter(x => x.reqRealm < 3 && x.kind === state.weaponKind);
      const pool = ((player.realmIdx >= 3 || rarity.key === 'EPIC' || rarity.key === 'LEGEND') && highList.length)
        ? highList
        : (basicList.length ? basicList : mList);
      const pickedM = pool[Math.floor(Math.random() * pool.length)] || mList[0];
      const crit = Number(((0.04 + Math.random() * 0.04) * rarity.mult).toFixed(2));
      const leech = Math.round((2 + Math.random() * 2) * rarity.mult);
      const atk = Math.round(5 * powerScale);
      return { id, type, rarity, reqRealm, icon: '📜', simbeopKey: pickedM.simbeop, name: `[${rarity.label}] ${pickedM.simbeop} 비급`, crit, leech, atk, score: Math.round(crit * 500 + leech * 15 + atk * 8), statText: `${pickedM.name} 세트 · 회심 +${Math.round(crit * 100)}% · 위력 +${atk}` };
    } else if (type === 'HEADBAND') {
      const mp = Math.round((10 + Math.random() * 6) * rarity.mult);
      const hp = Math.round(12 * powerScale);
      const crit = Number((0.02 * rarity.mult).toFixed(2));
      return { id, type, rarity, reqRealm, icon: '🎗️', name: `[${rarity.label}] ${['면포 머리띠', '청사 두건', '자하 옥관', '천하제일 금관'][rIdx]}`, mp, hp, crit, score: mp * 4 + hp * 2 + Math.round(crit * 400), statText: `내공 +${mp} · 기혈 +${hp} · 회심 +${Math.round(crit * 100)}%` };
    } else if (type === 'BRACELET') {
      const atk = Math.round((5 + Math.random() * 4) * powerScale);
      const def = Math.round(2 * powerScale);
      return { id, type, rarity, reqRealm, icon: '📿', name: `[${rarity.label}] ${['가죽 완갑', '청옥 팔찌', '현철 호완', '용린 신완'][rIdx]}`, atk, def, score: atk * 10 + def * 10, statText: `위력 +${atk} · 호신 +${def}` };
    } else if (type === 'RING') {
      const leech = Math.round((3 + Math.random() * 2) * rarity.mult);
      const crit = Number(((0.03 + Math.random() * 0.02) * rarity.mult).toFixed(2));
      return { id, type, rarity, reqRealm, icon: '💍', name: `[${rarity.label}] ${['구리 지환', '비취 반지', '혈옥 지환', '지존 신환'][rIdx]}`, leech, crit, score: leech * 18 + Math.round(crit * 500), statText: `흡기 +${leech} · 회심 +${Math.round(crit * 100)}%` };
    } else {
      const speed = Math.round((10 + Math.random() * 5) * rarity.mult);
      const def = Math.round(2 * powerScale);
      return { id, type, rarity, reqRealm, icon: '🥾', name: `[${rarity.label}] ${['삼베 짚신', '가죽 쾌화', '운보 비단화', '축지 신화'][rIdx]}`, speed, def, score: speed * 4 + def * 12, statText: `이속 +${speed} · 호신 +${def}` };
    }
  }

  function spawnLootDrop(x, y, creatureTier, isBoss = false) {
    if (isBoss) {
      // 보스는 100% 드랍, 고난이도 지역 보스(tier >= 6)는 2개 드랍
      const drops = creatureTier >= 6 ? 2 : 1;
      for (let i = 0; i < drops; i++) {
        const item = generateLootItem(creatureTier, true);
        const angle = Math.random() * Math.PI * 2, dist = 24 + Math.random() * 34;
        lootDrops.push({ x, y, tx: x + Math.cos(angle) * dist, ty: y + Math.sin(angle) * dist, bobPhase: Math.random() * Math.PI * 2, item });
      }
      return;
    }
    const dropChance = creatureTier === 1 ? 0.24 : (creatureTier === 2 ? 0.30 : (creatureTier === 3 ? 0.38 : 0.55));
    if (Math.random() > dropChance) return;
    const item = generateLootItem(creatureTier, false);
    const angle = Math.random() * Math.PI * 2, dist = 22 + Math.random() * 28;
    lootDrops.push({ x, y, tx: x + Math.cos(angle) * dist, ty: y + Math.sin(angle) * dist, bobPhase: Math.random() * Math.PI * 2, item });
  }

  function showLootToast(item) {
    const container = document.getElementById('lootToast');
    const div = document.createElement('div');
    div.className = 'toast-line'; div.style.color = item.rarity.color;
    div.textContent = `${item.icon} ${item.name} 습득 (${item.statText})`;
    container.appendChild(div);
    setTimeout(() => div.remove(), 2800);
  }

  function equipItem(itemId) {
    const idx = player.inventory.findIndex(it => it.id === itemId);
    if (idx === -1) return;
    const item = player.inventory[idx];
    const req = getItemReqRealm(item);
    if (player.realmIdx < req) {
      spawnFloatingText(player.x, player.y - 28, `⚠️ [${getRealmShortLabel(req)}] 경지 이상 착용 가능!`, '#ff8787', 16);
      return;
    }
    const prev = player.equipped[item.type];
    player.inventory.splice(idx, 1);
    if (prev) player.inventory.push(prev);
    player.equipped[item.type] = item;
    recalcPlayerMaxHp(); sound.playEquip();
    spawnFloatingText(player.x, player.y - 26, `${item.name} 장착!`, item.rarity.color, 16);
    renderInventoryUI();
    updateHUD();
    saveGame(false);
  }

  function toggleItemLock(itemId) {
    const it = player.inventory.find(x => x.id === itemId);
    if (!it) return;
    it.locked = !it.locked;
    sound.playUiClick();
    renderInventoryUI();
    saveGame(false);
  }

  function salvageItem(itemId) {
    const idx = player.inventory.findIndex(it => it.id === itemId);
    if (idx === -1) return;
    const item = player.inventory[idx];
    if (item.locked) {
      spawnFloatingText(player.x, player.y - 26, '🔒 잠긴 장비는 흡수할 수 없습니다.', '#ffd43b', 15);
      return;
    }
    player.inventory.splice(idx, 1);
    const mult = item.rarity.mult;
    const sGain = Math.round(14 * mult);
    const stGain = (item.rarity.key === 'EPIC' || item.rarity.key === 'LEGEND') ? 2 : (item.rarity.key === 'RARE' ? 1 : (Math.random() < 0.45 ? 1 : 0));
    player.hp = Math.min(player.maxHp, player.hp + Math.round(20 * mult));
    player.exp += Math.round(4 * mult);
    player.silver = (player.silver || 0) + sGain;
    player.stones = (player.stones || 0) + stGain;
    checkAchievements();
    sound.playPotion(); renderInventoryUI(); updateHUD();
    saveGame(false);
  }

  function salvageAllItems(maxRarityFilter = null) {
    if (player.inventory.length === 0) return;
    if (maxRarityFilter === 'NONE') return;
    const maxRank = maxRarityFilter ? (RARITY_RANK[maxRarityFilter] ?? 3) : 3;
    let totalHeal = 0, totalExp = 0, totalSilver = 0, totalStones = 0, count = 0;
    const kept = [];
    for (const item of player.inventory) {
      const rKey = (item.rarity && item.rarity.key) || 'COMMON';
      const rank = RARITY_RANK[rKey] ?? 0;
      if (!item.locked && !item.affix && rank <= maxRank) {
        const mult = item.rarity.mult;
        totalHeal += Math.round(20 * mult);
        totalExp += Math.round(4 * mult);
        totalSilver += Math.round(14 * mult);
        totalStones += (rKey === 'EPIC' || rKey === 'LEGEND') ? 2 : (rKey === 'RARE' ? 1 : (Math.random() < 0.45 ? 1 : 0));
        count++;
      } else {
        kept.push(item);
      }
    }
    if (count === 0) return;
    player.inventory = kept;
    player.unseenLootCount = 0;
    player.hp = Math.min(player.maxHp, player.hp + totalHeal);
    player.exp += totalExp;
    player.silver = (player.silver || 0) + totalSilver;
    player.stones = (player.stones || 0) + totalStones;
    if (player.exp >= player.nextExp && player.realmIdx < 7 && !player.canBreakthrough) {
      player.canBreakthrough = true;
      document.getElementById('btnBreakthrough').style.display = 'block';
    }
    checkAchievements();
    sound.playPotion();
    spawnFloatingText(player.x, player.y - 30, `🩸 ${count}개 흡수 (+${totalHeal} HP · 🪙${totalSilver}${totalStones > 0 ? ` · 💎${totalStones}` : ''})`, '#ff8787', 15);
    renderInventoryUI();
    updateHUD();
    saveGame(false);
  }

  function getItemEffectiveScore(it, simbeopKey = null) {
    return MuEcon.calcItemEffectiveScore(it, simbeopKey);
  }

  function autoEquipBest() {
    let changed = false;
    const curM = getCurrentMartial();
    const itemEffScore = (it) => getItemEffectiveScore(it, curM.simbeop);
    for (const type of ['WEAPON', 'ARMOR', 'RELIC', 'HEADBAND', 'BRACELET', 'RING', 'BOOTS']) {
      let bestItem = null;
      for (const it of player.inventory) {
        if (it.type === type && player.realmIdx >= getItemReqRealm(it)) {
          const curScore = player.equipped[type] ? itemEffScore(player.equipped[type]) : -1;
          const candScore = itemEffScore(it);
          if (candScore > curScore && (!bestItem || candScore > itemEffScore(bestItem))) bestItem = it;
        }
      }
      if (bestItem) { equipItem(bestItem.id); changed = true; }
    }
    if (changed) spawnFloatingText(player.x, player.y - 30, '최상급 비급·장비 일괄 장착!', '#fcc419', 17);
  }

  function toggleInventory(force) {
    state.invOpen = typeof force === 'boolean' ? force : !state.invOpen;
    document.getElementById('charWindow').style.display = state.invOpen ? 'flex' : 'none';
    if (state.invOpen) { player.unseenLootCount = 0; renderInventoryUI(); }
  }

  function renderInventoryUI() {
    const elSil = document.getElementById('uiSilver');
    const elSto = document.getElementById('uiStones');
    if (elSil) elSil.textContent = String(player.silver || 0);
    if (elSto) elSto.textContent = String(player.stones || 0);
    if (state.invTab === 'ECON') renderEconUI();
    if (state.invTab === 'ACH') renderAchUI();
    const { WEAPON: w, ARMOR: a, RELIC: r, HEADBAND: hb, BRACELET: br, RING: rg, BOOTS: bt } = player.equipped;
    const gear = getGearStats();
    const eqMap = [
      ['eqWeaponName', w, '수련용 철검', '#e2e8f0'],
      ['eqArmorName', a, '삼베 무복', '#e2e8f0'],
      ['eqRelicName', r, '기초 토납법', '#94a3b8'],
      ['eqHeadbandName', hb, '삼베 두건', '#94a3b8'],
      ['eqBraceletName', br, '낡은 완갑', '#94a3b8'],
      ['eqRingName', rg, '구리 지환', '#94a3b8'],
      ['eqBootsName', bt, '삼베 짚신', '#94a3b8']
    ];
    for (const [elId, eq, defTxt, defCol] of eqMap) {
      const el = document.getElementById(elId);
      if (el) {
        el.textContent = eq ? `${eq.name}${eq.affixText ? ` [${eq.affixText}]` : ''}` : defTxt;
        el.style.color = eq ? eq.rarity.color : defCol;
      }
    }

    const minDc = 24 + gear.bonusAtk, maxDc = 58 + Math.round(gear.bonusAtk * 1.5);
    document.getElementById('pdGuildTag').textContent = state.faction.guildTitle;
    document.getElementById('pdRealm').textContent = state.faction.realms[player.realmIdx];
    document.getElementById('pdExp').textContent = `${Math.min(100, Math.floor((player.exp / player.nextExp) * 100))}%`;
    document.getElementById('pdHp').textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    document.getElementById('pdDc').textContent = `${minDc} - ${maxDc}`;
    document.getElementById('pdAc').textContent = `${4 + gear.defense} - ${8 + gear.defense * 2}`;
    document.getElementById('pdCrit').textContent = `${Math.round(gear.critChance * 100)}%`;
    document.getElementById('pdLeech').textContent = `+${gear.leechHp} 기혈`;

    pdCtx.clearRect(0, 0, 140, 165);
    pdCtx.save(); pdCtx.translate(70, 145); pdCtx.scale(1, 0.38);
    pdCtx.strokeStyle = player.equipped.WEAPON ? player.equipped.WEAPON.runeColor : state.faction.themeColor;
    pdCtx.lineWidth = 3;
    pdCtx.beginPath(); pdCtx.arc(0, 0, 42, 0, Math.PI * 2); pdCtx.stroke();
    pdCtx.restore();
    const pdHeroKey = getHeroSkinKey();
    const pdImg = spriteAssets.loaded && (spriteAssets[pdHeroKey].idle[1] || spriteAssets[pdHeroKey].idle[0]);
    if (pdImg) {
      const sc = Math.min(115 / pdImg.width, 130 / pdImg.height);
      const dw = pdImg.width * sc, dh = pdImg.height * sc;
      pdCtx.save();
      if (player.equipped.WEAPON && player.equipped.WEAPON.rarity.key !== 'COMMON') {
        pdCtx.filter = `drop-shadow(0 0 8px ${player.equipped.WEAPON.runeColor})`;
      }
      pdCtx.drawImage(pdImg, 70 - dw / 2, 144 - dh, dw, dh);
      pdCtx.restore();
    } else {
      const pdSprite = getBakedHDWarriorSprite(0.5, 0, 0, 1, gear, false);
      pdCtx.drawImage(pdSprite, 70 - 62, 142 - 122, 136, 148);
    }

    document.getElementById('bagCount').textContent = player.inventory.length;
    const grid = document.getElementById('bagGrid');
    grid.innerHTML = '';
    if (player.inventory.length === 0) {
      grid.innerHTML = '<div style="color:#8c826b; font-size:12px; padding:10px;">행낭이 비어 있습니다. 야생 수련을 통해 비급과 신병을 습득하십시오.</div>';
      return;
    }
    const curSimbeop = getCurrentMartial().simbeop;
    const sorted = [...player.inventory].sort((x, y) => getItemEffectiveScore(y, curSimbeop) - getItemEffectiveScore(x, curSimbeop));
    for (const item of sorted) {
      const card = document.createElement('div');
      card.className = 'loot-card'; card.style.borderColor = item.rarity.color;
      const itemImg = spriteAssets.items[item.type] && spriteAssets.items[item.type][item.rarity.key];
      const iconHtml = itemImg
        ? `<img src="${itemImg.src}" style="width:34px;height:34px;border-radius:4px;border:1px solid ${item.rarity.color};object-fit:contain;flex-shrink:0;">`
        : `<span style="font-size:20px;">${item.icon}</span>`;
      const curEq = player.equipped[item.type];
      const delta = curEq ? Math.round(getItemEffectiveScore(item, curSimbeop) - getItemEffectiveScore(curEq, curSimbeop)) : null;
      const cmpHtml = delta === null
        ? `<span style="font-size:10px;font-weight:800;color:#fcc419;margin-left:4px;">NEW</span>`
        : (delta > 0
            ? `<span style="font-size:10px;font-weight:800;color:#69db7c;margin-left:4px;">▲+${delta}</span>`
            : (delta < 0
                ? `<span style="font-size:10px;font-weight:800;color:#ff8787;margin-left:4px;">▼${delta}</span>`
                : `<span style="font-size:10px;font-weight:800;color:#adb5bd;margin-left:4px;">=</span>`));
      const lockIcon = item.locked ? '🔒' : '🔓';
      const reqRealm = getItemReqRealm(item);
      const canWear = player.realmIdx >= reqRealm;
      const reqBadge = reqRealm > 0
        ? `<div style="font-size:10px;font-weight:800;color:${canWear ? '#a9e34b' : '#ff8787'};margin-top:2px;">요구 경지: ${getRealmShortLabel(reqRealm)}${canWear ? '' : ' (부족)'}</div>`
        : '';
      const synBadge = (item.type === 'RELIC' && item.simbeopKey === curSimbeop)
        ? `<div style="font-size:10px;font-weight:800;color:#69db7c;margin-top:2px;">✨ 심법 일치 (위력+25%)</div>`
        : '';
      const affixBadge = item.affixText
        ? `<div style="font-size:10px;font-weight:800;color:#fcc419;margin-top:2px;">🔥 각인: ${item.affixText}</div>`
        : '';
      card.innerHTML = `
        <div class="loot-card-top">
          ${iconHtml}
          <div style="min-width:0;flex:1;">
            <div class="loot-card-title" style="color:${item.rarity.color}">${item.name}${cmpHtml}</div>
            <div class="loot-card-stat">${item.statText}</div>
            ${synBadge}
            ${affixBadge}
            ${reqBadge}
          </div>
        </div>
        <div class="loot-card-btns">
          <button class="btn-wear" ${canWear ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;background:#3a2424;border-color:#9e4747;color:#ffc9c9;"'}>${canWear ? '장착/수련' : `${getRealmShortLabel(reqRealm)} 필요`}</button>
          <button class="btn-lock" title="잠금 (흡수 보호)" style="background:${item.locked ? '#4d3d12' : '#24201a'};border:1px solid ${item.locked ? '#fcc419' : '#594b34'};color:${item.locked ? '#ffe066' : '#adb5bd'};padding:3px 6px;border-radius:3px;font-size:11px;cursor:pointer;">${lockIcon}</button>
          <button class="btn-sell" ${item.locked ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}>흡수</button>
        </div>
      `;
      card.querySelector('.btn-wear').addEventListener('click', () => equipItem(item.id));
      card.querySelector('.btn-lock').addEventListener('click', () => toggleItemLock(item.id));
      card.querySelector('.btn-sell').addEventListener('click', () => salvageItem(item.id));
      grid.appendChild(card);
    }
  }

  const keys = {};
  const mouse = { x: width / 2, y: height / 2, active: false, down: false };
  const joystick = { active: false, id: null, startX: 0, startY: 0, dx: 0, dy: 0, maxR: 48, startTime: 0, moved: false };
  const touchAttack = { active: false, id: null };

  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!state.started) return;
    if (state.npcDialogOpen) {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyG') {
        e.preventDefault();
        closeNpcDialog(true);
      }
      return;
    }
    if (e.code === 'KeyI' || e.code === 'KeyC' || e.code === 'Tab') { e.preventDefault(); toggleInventory(); return; }
    if (e.code === 'KeyK') { e.preventDefault(); toggleMartialWindow(); return; }
    if (e.code === 'KeyO') { e.preventDefault(); toggleSettingsWindow(); return; }
    if (e.code === 'KeyM') { e.preventDefault(); toggleZoneWindow(); return; }
    if (e.code === 'Escape') {
      if (state.zoneOpen) { toggleZoneWindow(false); return; }
      if (state.settingsOpen) { toggleSettingsWindow(false); return; }
      if (state.invOpen) { toggleInventory(false); return; }
      if (state.martialOpen) { toggleMartialWindow(false); return; }
    }
    if (state.invOpen || state.martialOpen || state.settingsOpen || state.zoneOpen) return;
    keys[e.code] = true;
    if (e.code === 'KeyG') { e.preventDefault(); interactGuideNpc(); return; }
    if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); tryDash(); }
    if (e.code === 'KeyJ') tryAttack();
    if (e.code === 'KeyQ') tryWhirlwind();
    if (e.code === 'KeyE') tryRiftSlam();
    if (e.code === 'KeyF') trySwordWave(false);
    if (e.code === 'KeyV') trySwordDomain();
    if (e.code === 'KeyT') toggleAutoHunt();
    if (e.code === 'Digit1') usePotion();
    if (e.code === 'KeyZ') toggleMeditate();
    if (e.code === 'KeyR' && player.canBreakthrough) triggerBreakthrough();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { Object.keys(keys).forEach(k => { keys[k] = false; }); mouse.down = false; touchAttack.active = false; });
  canvas.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; });
  canvas.addEventListener('mousedown', (e) => {
    if (!state.started || state.invOpen || state.martialOpen || state.settingsOpen || state.zoneOpen || state.npcDialogOpen) return;
    if (e.button === 0) {
      for (const pt of getZonePortals()) {
        const psp = toScreen(pt.x, pt.y);
        if (Math.abs(e.clientX - psp.x) <= 42 && e.clientY >= psp.y - 105 && e.clientY <= psp.y + 24) {
          switchZone(pt.targetZone);
          return;
        }
      }
      const npc = getGuideNpc();
      const nsp = toScreen(npc.x, npc.y);
      if (Math.abs(e.clientX - nsp.x) <= 44 && e.clientY >= nsp.y - 145 && e.clientY <= nsp.y + 18) {
        interactGuideNpc();
        return;
      }
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; mouse.down = true; tryAttack(false);
    }
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; });

  // 멀티터치 복합 입력: 첫 손가락은 플로팅 조이스틱, 두 번째 손가락은 동시 공격
  canvas.addEventListener('touchstart', (e) => {
    if (!state.started || state.invOpen || state.martialOpen || state.npcDialogOpen) return;
    e.preventDefault(); sound.init();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (!joystick.active) {
        joystick.active = true;
        joystick.id = t.identifier;
        joystick.startX = t.clientX;
        joystick.startY = t.clientY;
        joystick.dx = 0;
        joystick.dy = 0;
        joystick.maxR = width <= 480 ? 44 : 52;
        joystick.startTime = performance.now();
        joystick.moved = false;
      } else if (!touchAttack.active && t.identifier !== joystick.id) {
        touchAttack.active = true;
        touchAttack.id = t.identifier;
        tryAttack(true);
      }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    if (!joystick.active) return;
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joystick.id) {
        const rawX = t.clientX - joystick.startX, rawY = t.clientY - joystick.startY, dist = Math.hypot(rawX, rawY);
        if (dist > 8) joystick.moved = true;
        if (dist > 0) {
          const clamped = Math.min(dist, joystick.maxR);
          joystick.dx = (rawX / dist) * (clamped / joystick.maxR);
          joystick.dy = (rawY / dist) * (clamped / joystick.maxR);
        }
      }
    }
  }, { passive: false });
  const endJoy = (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joystick.id) {
        const elapsed = performance.now() - joystick.startTime;
        if (!joystick.moved && elapsed < 240 && state.started && !state.invOpen) {
          tryAttack(true);
        }
        joystick.active = false; joystick.dx = 0; joystick.dy = 0;
      } else if (t.identifier === touchAttack.id) {
        touchAttack.active = false;
      }
    }
  };
  canvas.addEventListener('touchend', endJoy); canvas.addEventListener('touchcancel', endJoy);

  function toggleAutoHunt(force, mode) {
    if (typeof force === 'boolean') {
      state.autoHunt = force;
      if (mode) state.autoHuntMode = mode;
    } else if (mode) {
      if (state.autoHunt && state.autoHuntMode === mode) {
        state.autoHunt = false;
      } else {
        state.autoHunt = true;
        state.autoHuntMode = mode;
      }
    } else {
      state.autoHunt = !state.autoHunt;
    }

    const isBasicOn = state.autoHunt && state.autoHuntMode === 'BASIC';
    const isSkillOn = state.autoHunt && state.autoHuntMode === 'SKILL';
    const btnBasic = document.getElementById('btnAutoBasic');
    const lblBasic = document.getElementById('autoBasicLbl');
    const btnSkill = document.getElementById('btnAutoSkill');
    const lblSkill = document.getElementById('autoSkillLbl');

    if (btnBasic) btnBasic.classList.toggle('auto-on', isBasicOn);
    if (lblBasic) lblBasic.textContent = isBasicOn ? '평타ON' : '자동평타';
    if (btnSkill) btnSkill.classList.toggle('auto-on', isSkillOn);
    if (lblSkill) lblSkill.textContent = isSkillOn ? '스킬ON' : '자동스킬';

    if (state.started && typeof force !== 'boolean') {
      const msg = !state.autoHunt
        ? '자동 사냥 해제'
        : (state.autoHuntMode === 'BASIC' ? '🗡️ 자동 사냥 (일반 공격만)!' : '⚡ 자동 사냥 (스킬 사용)!');
      spawnFloatingText(player.x, player.y - 32, msg, state.autoHunt ? '#69db7c' : '#adb5bd', 17);
      if (state.autoHunt) {
        autoEquipBest();
        if (player.canBreakthrough) triggerBreakthrough();
      }
    }
  }

  function bindSlotAction(id, fn, jeongsaKey) {
    const el = document.getElementById(id);
    if (!el) return;
    const invoke = () => {
      if (window.__jeongsaActive && jeongsaKey && typeof window.__jeongsaAction === 'function') {
        window.__jeongsaAction(jeongsaKey);
        return;
      }
      if (state.started) fn();
    };
    el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); sound.init(); invoke(); }, { passive: false });
    el.addEventListener('click', () => { invoke(); });
  }
  bindSlotAction('slotAttack', () => tryAttack(true));
  bindSlotAction('slotWhirl', () => tryWhirlwind());
  bindSlotAction('slotSlam', () => tryRiftSlam(true));
  bindSlotAction('slotWave', () => trySwordWave(true));
  bindSlotAction('slotDomain', () => trySwordDomain());
  bindSlotAction('slotDash', () => tryDash());
  bindSlotAction('slotPotion', () => usePotion());

  // 모바일 듀얼 썸 컨트롤러 바인딩 (정사대전 활성 시 정사대전 액션으로 직결)
  bindSlotAction('mBtnWhirl', () => tryWhirlwind(), 'Q');
  bindSlotAction('mBtnSlam', () => tryRiftSlam(true), 'E');
  bindSlotAction('mBtnWave', () => trySwordWave(true), 'F');
  bindSlotAction('mBtnDomain', () => trySwordDomain(), 'V');
  bindSlotAction('mBtnDash', () => tryDash(), 'DASH');
  bindSlotAction('mBtnPot', () => usePotion());
  bindSlotAction('mBtnMed', () => toggleMeditate());

  const mBtnAtk = document.getElementById('mBtnAtk');
  if (mBtnAtk) {
    let atkTouchId = null;
    const startAtk = (e) => {
      e.preventDefault(); e.stopPropagation(); sound.init();
      if (window.__jeongsaActive && typeof window.__jeongsaAction === 'function') {
        mBtnAtk.classList.add('pressed');
        if (e.changedTouches && e.changedTouches[0]) atkTouchId = e.changedTouches[0].identifier;
        window.__jeongsaAction('ATK');
        return;
      }
      if (!state.started) return;
      mBtnAtk.classList.add('pressed');
      if (e.changedTouches && e.changedTouches[0]) atkTouchId = e.changedTouches[0].identifier;
      touchAttack.active = true;
      tryAttack(true);
    };
    const endAtk = (e) => {
      if (e.changedTouches && atkTouchId !== null) {
        let matched = false;
        for (const t of e.changedTouches) { if (t.identifier === atkTouchId) matched = true; }
        if (!matched) return;
      }
      atkTouchId = null;
      touchAttack.active = false;
      mBtnAtk.classList.remove('pressed');
    };
    mBtnAtk.addEventListener('touchstart', startAtk, { passive: false });
    mBtnAtk.addEventListener('touchend', endAtk, { passive: false });
    mBtnAtk.addEventListener('touchcancel', endAtk, { passive: false });
    mBtnAtk.addEventListener('mousedown', (e) => {
      e.preventDefault(); e.stopPropagation(); sound.init();
      if (window.__jeongsaActive && typeof window.__jeongsaAction === 'function') {
        mBtnAtk.classList.add('pressed');
        window.__jeongsaAction('ATK');
        return;
      }
      if (state.started) { mBtnAtk.classList.add('pressed'); touchAttack.active = true; tryAttack(true); }
    });
    window.addEventListener('mouseup', () => { if (mBtnAtk.classList.contains('pressed')) { mBtnAtk.classList.remove('pressed'); touchAttack.active = false; } });
  }

  const mMovePad = document.getElementById('mobileMovePad');
  const mMoveKnob = document.getElementById('mobileMoveKnob');
  // 고정형 조이스틱 비활성화 — 화면 터치 이동형(플로팅) 조이스틱만 단독 사용
  if (false && mMovePad && mMoveKnob) {
    let padTouchId = null;
    let padCx = 0, padCy = 0, padMaxR = 40;
    const updatePad = (clientX, clientY) => {
      const rx = clientX - padCx, ry = clientY - padCy;
      const dist = Math.hypot(rx, ry);
      const clamped = Math.min(dist, padMaxR);
      const ang = dist > 0.01 ? Math.atan2(ry, rx) : 0;
      const ox = Math.cos(ang) * clamped, oy = Math.sin(ang) * clamped;
      mMoveKnob.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px)`;
      joystick.active = true;
      joystick.moved = dist > 6;
      joystick.dx = dist > 0.01 ? (ox / padMaxR) : 0;
      joystick.dy = dist > 0.01 ? (oy / padMaxR) : 0;
    };
    const resetPad = () => {
      padTouchId = null;
      joystick.active = false;
      joystick.dx = 0; joystick.dy = 0;
      mMoveKnob.style.transform = 'translate(0px, 0px)';
    };
    mMovePad.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation(); sound.init();
      const t = e.changedTouches[0];
      if (!t) return;
      const rect = mMovePad.getBoundingClientRect();
      padCx = rect.left + rect.width / 2;
      padCy = rect.top + rect.height / 2;
      padMaxR = Math.max(30, rect.width * 0.36);
      padTouchId = t.identifier;
      joystick.id = t.identifier;
      updatePad(t.clientX, t.clientY);
    }, { passive: false });
    mMovePad.addEventListener('touchmove', (e) => {
      if (padTouchId === null) return;
      e.preventDefault(); e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier === padTouchId) { updatePad(t.clientX, t.clientY); break; }
      }
    }, { passive: false });
    const endPad = (e) => {
      if (padTouchId === null) return;
      for (const t of e.changedTouches) {
        if (t.identifier === padTouchId) { resetPad(); break; }
      }
    };
    mMovePad.addEventListener('touchend', endPad, { passive: false });
    mMovePad.addEventListener('touchcancel', endPad, { passive: false });
  }

  document.getElementById('btnAutoBasic').addEventListener('click', () => { if (state.started) toggleAutoHunt(undefined, 'BASIC'); });
  document.getElementById('btnAutoSkill').addEventListener('click', () => { if (state.started) toggleAutoHunt(undefined, 'SKILL'); });
  document.getElementById('btnMartial').addEventListener('click', () => { if (state.started) toggleMartialWindow(); });
  document.getElementById('btnMartialClose').addEventListener('click', () => toggleMartialWindow(false));
  document.getElementById('btnInv').addEventListener('click', () => { if (state.started) toggleInventory(); });
  document.getElementById('btnInvClose').addEventListener('click', () => toggleInventory(false));
  document.getElementById('btnAutoEquip').addEventListener('click', () => { autoEquipBest(); sound.playEquip(); saveGame(false); });
  document.getElementById('btnSalvageAll').addEventListener('click', () => salvageAllItems(null));
  document.getElementById('tabBtnBag').addEventListener('click', () => switchInvTab('BAG'));
  document.getElementById('tabBtnEcon').addEventListener('click', () => switchInvTab('ECON'));
  document.getElementById('tabBtnAch').addEventListener('click', () => switchInvTab('ACH'));
  document.getElementById('btnSound').addEventListener('click', () => {
    sound.init();
    userSettings.muted = !userSettings.muted;
    saveSettings();
    if (!userSettings.muted && state.started) sound.startBgm(state.faction.key);
    syncSettingsUI();
  });
  const btnFullscreen = document.getElementById('btnFullscreen');
  if (btnFullscreen) {
    const syncFsUi = () => {
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      const ic = document.getElementById('fullscreenIcon');
      if (ic) ic.textContent = isFs ? '🗗' : '⛶';
      const lbl = btnFullscreen.querySelector('span:last-child');
      if (lbl) lbl.textContent = isFs ? '창모드' : '전체';
    };
    btnFullscreen.addEventListener('click', () => {
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      if (isFs) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document);
        return;
      }
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        try {
          const p = req.call(el);
          if (p && typeof p.catch === 'function') {
            p.catch(() => spawnFloatingText(player.x, player.y - 56, '📱 Safari: 공유 → "홈 화면에 추가"로 전체화면 실행!', '#ffe066', 16));
          }
        } catch (err) {
          spawnFloatingText(player.x, player.y - 56, '📱 Safari: 공유 → "홈 화면에 추가"로 전체화면 실행!', '#ffe066', 16);
        }
      } else {
        spawnFloatingText(player.x, player.y - 56, '📱 Safari: 공유 → "홈 화면에 추가"로 전체화면 실행!', '#ffe066', 16);
      }
    });
    document.addEventListener('fullscreenchange', syncFsUi);
    document.addEventListener('webkitfullscreenchange', syncFsUi);
  }
  document.getElementById('btnSettings').addEventListener('click', () => toggleSettingsWindow());
  document.getElementById('btnSettingsClose').addEventListener('click', () => toggleSettingsWindow(false));
  document.getElementById('btnZoneClose').addEventListener('click', () => toggleZoneWindow(false));
  const mmHeader = document.querySelector('#minimapBox .minimap-header');
  if (mmHeader) {
    mmHeader.title = '클릭하여 지역/비경 이동 (M)';
    mmHeader.addEventListener('click', () => { if (state.started) toggleZoneWindow(); });
  }
  if (miniCanvas) {
    miniCanvas.title = '클릭하여 전체 지도 보기';
    miniCanvas.addEventListener('click', () => openWorldMap());
  }
  const mmCoords = document.getElementById('uiCoords');
  if (mmCoords) {
    mmCoords.title = '클릭하여 전체 지도 보기';
    mmCoords.addEventListener('click', () => openWorldMap());
  }
  document.getElementById('btnContinueGame').addEventListener('click', continueFromSave);
  document.getElementById('btnReset').addEventListener('click', () => {
    if (state.started && state.running) saveGame(false);
    state.started = false;
    document.body.classList.remove('in-game');
    sound.stopBgm();
    toggleAutoHunt(false);
    toggleInventory(false);
    toggleSettingsWindow(false);
    toggleZoneWindow(false);
    closeNpcDialog(false);
    document.getElementById('modalOverlay').style.display = 'none';
    document.getElementById('titleScreen').style.display = 'flex';
    refreshContinueBanner();
  });
  document.getElementById('btnModalRevive').addEventListener('click', reviveAtSafeZone);
  document.getElementById('btnModalRestart').addEventListener('click', resetGame);
  document.getElementById('btnNpcConfirm').addEventListener('click', () => closeNpcDialog(true));
  document.getElementById('btnNpcSkip').addEventListener('click', () => { closeNpcDialog(false); completeTutorial(false); });
  document.getElementById('btnTalkNpc').addEventListener('click', interactGuideNpc);

  document.getElementById('optMuted').addEventListener('change', (e) => {
    sound.init();
    userSettings.muted = !!e.target.checked;
    saveSettings();
    if (!userSettings.muted && state.started) sound.startBgm(state.faction.key);
  });
  document.getElementById('optSfxVol').addEventListener('input', (e) => {
    userSettings.sfxVol = Math.max(0, Math.min(1, Number(e.target.value) / 100));
    const el = document.getElementById('optSfxVal');
    if (el) el.textContent = `${e.target.value}%`;
    saveSettings();
  });
  document.getElementById('optBgmVol').addEventListener('input', (e) => {
    sound.init();
    userSettings.bgmVol = Math.max(0, Math.min(1, Number(e.target.value) / 100));
    const el = document.getElementById('optBgmVal');
    if (el) el.textContent = `${e.target.value}%`;
    saveSettings();
    if (state.started && userSettings.bgmVol > 0 && !userSettings.muted) sound.startBgm(state.faction.key);
  });
  document.getElementById('optAutoPotionHp').addEventListener('change', (e) => {
    userSettings.autoPotionHp = Number(e.target.value) || 55;
    saveSettings();
  });
  document.getElementById('optAutoSalvageMax').addEventListener('change', (e) => {
    userSettings.autoSalvageMaxRarity = e.target.value || 'RARE';
    saveSettings();
  });
  document.getElementById('optAutoDodge').addEventListener('change', (e) => {
    userSettings.autoDodge = !!e.target.checked;
    saveSettings();
  });
  document.getElementById('optGraphics').addEventListener('change', (e) => {
    userSettings.graphics = e.target.value === 'low' ? 'low' : 'high';
    saveSettings();
  });
  document.getElementById('btnManualSave').addEventListener('click', () => {
    if (saveGame(true)) sound.playUiClick();
  });
  document.getElementById('btnDeleteSave').addEventListener('click', () => {
    if (confirm('저장된 수련 기록을 모두 삭제하시겠습니까?')) {
      clearGameSave();
      sound.playUiClick();
      spawnFloatingText(player.x, player.y - 36, '저장 기록이 삭제되었습니다.', '#ff8787', 15);
    }
  });
  const btnExportSave = document.getElementById('btnExportSave');
  if (btnExportSave) {
    btnExportSave.addEventListener('click', () => {
      const box = document.getElementById('optSaveData');
      const raw = state.started ? JSON.stringify(serializeGame()) : MuStorage.getRawSaveString();
      if (!raw) {
        spawnFloatingText(player.x, player.y - 36, '내보낼 저장 기록이 없습니다.', '#ff8787', 14);
        return;
      }
      if (box) { box.value = raw; box.focus(); box.select(); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(raw).catch(() => {});
      }
      sound.playUiClick();
      spawnFloatingText(player.x, player.y - 36, '📋 수련 기록 백업 생성 (복사됨)', '#a5d8ff', 15);
    });
  }
  const btnImportSave = document.getElementById('btnImportSave');
  if (btnImportSave) {
    btnImportSave.addEventListener('click', () => {
      const box = document.getElementById('optSaveData');
      const raw = (box && box.value.trim()) || '';
      if (!raw) {
        spawnFloatingText(player.x, player.y - 36, '백업 JSON을 먼저 붙여넣으세요.', '#ff8787', 14);
        return;
      }
      try {
        const data = MuStorage.parseBackupJson(raw, FACTIONS);
        if (!data || !MuStorage.writeRawSave(data)) throw new Error('INVALID_SAVE');
        lastSavedAt = data.savedAt || Date.now();
        updateSaveStatusText();
        refreshContinueBanner();
        toggleSettingsWindow(false);
        continueFromSave();
        spawnFloatingText(player.x, player.y - 44, '📥 백업 수련 기록을 복원했습니다!', '#69db7c', 16);
      } catch (_) {
        sound.playUiClick();
        spawnFloatingText(player.x, player.y - 36, '올바르지 않은 백업 데이터입니다.', '#ff8787', 14);
      }
    });
  }

  function usePotion() {
    if (!state.running || state.invOpen || player.potions <= 0 || player.potionCooldown > 0 || player.hp >= player.maxHp) return;
    player.potions -= 1; player.potionCooldown = 3.0;
    const heal = Math.round(player.maxHp * 0.48);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    sound.playPotion();
    spawnFloatingText(player.x, player.y - 26, `+${heal} 기혈 회복`, '#51cf66', 18);
    spawnParticles(player.x, player.y, '#51cf66', 16, 180);
  }

  function toggleMeditate(force, silent = false) {
    if (!state.started || !state.running || state.invOpen || state.martialOpen || state.settingsOpen || state.zoneOpen) return;
    const next = typeof force === 'boolean' ? force : !player.meditating;
    if (next === player.meditating) return;
    if (next && isSkillBusy()) return;
    player.meditating = next;
    if (next) {
      player.vx = 0; player.vy = 0;
      if (!silent) {
        sound.playUiClick();
        spawnFloatingText(player.x, player.y - 36, '🧘 운기조식 시작 (내공·기혈 회복)', '#74c0fc', 16);
      }
      spawnParticles(player.x, player.y, '#74c0fc', 12, 120);
    } else if (!silent) {
      spawnFloatingText(player.x, player.y - 34, '운기조식 종료', '#d8cfa8', 14);
    }
    updateHUD(true);
  }

  function triggerShake(intensity, duration = 0.16) {
    // 전투 시 화면 흔들림 제거 (수동 이동·경공 회피 외에는 시점 고정)
    void intensity; void duration;
  }

  function spawnFloatingText(x, y, text, color = '#fff', size = 18) {
    floatingTexts.push({ x: x + (Math.random() - 0.5) * 18, y: y - 34, vy: -72 - Math.random() * 20, text, color, size, life: 0.85, maxLife: 0.85 });
  }

  function spawnParticles(x, y, color, count = 10, speed = 220) {
    const finalCount = userSettings.graphics === 'low' ? Math.max(2, Math.ceil(count * 0.45)) : count;
    for (let i = 0; i < finalCount; i++) {
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * speed;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 2.5 + Math.random() * 3.5, color, life: 0.28 + Math.random() * 0.22, maxLife: 0.5 });
    }
  }

  function findNearestEnemy(maxRange = 300) {
    let best = null, bestDist = maxRange;
    for (const e of enemies) { if (e.hp <= 0) continue; const d = Math.hypot(e.x - player.x, e.y - player.y); if (d < bestDist) { bestDist = d; best = e; } }
    return best;
  }

  function tryDash() {
    if (!state.running || state.invOpen || player.dashTimer > 0 || player.dashCooldown > 0 || player.slamCastTimer > 0) return;
    if (player.stamina < CONFIG.PLAYER.DASH_COST) { spawnFloatingText(player.x, player.y, '내공 부족!', '#fcc419', 14); return; }
    player.stamina -= CONFIG.PLAYER.DASH_COST; player.dashTimer = CONFIG.PLAYER.DASH_DURATION; player.dashCooldown = CONFIG.PLAYER.DASH_COOLDOWN; player.invulnTimer = CONFIG.PLAYER.INVULN_DASH;
    let mx = 0, my = 0;
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1; if (keys['KeyS'] || keys['ArrowDown']) my += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1; if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
    if (joystick.active) { mx = joystick.dx; my = joystick.dy; }
    player.dashAngle = Math.hypot(mx, my) > 0.1 ? Math.atan2(my / CONFIG.ISO_SCALE_Y, mx) : player.angle;
    player.angle = player.dashAngle;
    sound.playDash(); triggerShake(4, 0.1); spawnParticles(player.x, player.y, state.faction.themeColor, 12, 180);
    advanceTutorial('DASH');
  }

  function isSkillBusy() {
    return player.slamCastTimer > 0 || player.whirlTimer > 0 || player.domainTimer > 0 || projectiles.length > 0 || player.skillCastLock > 0;
  }

  function queueSkill(type, arg = false) {
    const waitMax = Math.max(0.75, player.whirlTimer + 0.3, player.domainTimer + 0.3, player.slamCastTimer + 0.4);
    player.queuedSkill = { type, arg, expiresAt: state.time + waitMax };
  }

  function runQueuedSkill(q) {
    if (q.type === 'WHIRL') tryWhirlwind();
    else if (q.type === 'SLAM') tryRiftSlam(q.arg);
    else if (q.type === 'WAVE') trySwordWave(q.arg);
    else if (q.type === 'DOMAIN') trySwordDomain();
  }

  function tryWhirlwind() {
    if (!state.running || state.invOpen || player.whirlCooldown > 0) return;
    if (isSkillBusy()) { queueSkill('WHIRL'); return; }
    const spec = CONFIG.PLAYER.SKILLS.WHIRLWIND, gear = getGearStats(), mTier = getMartialTier();
    const m = getCurrentMartial(), isJin = isJinMartial(m), isAwk = player.awakened && isHighestMartial(m), vfx = getRealmVfxLevel();
    if (player.stamina < spec.COST) { spawnFloatingText(player.x, player.y, '내공 부족!', '#4dabf7', 14); return; }
    const target = findNearestEnemy(spec.RADIUS);
    if (target) player.angle = Math.atan2(target.y - player.y, target.x - player.x);
    player.stamina -= spec.COST;
    player.whirlCooldown = spec.COOLDOWN * gear.cdMult;
    player.swingAnim = 0.28; player.swingMax = 0.28; player.swingDir = 1; player.skillCastLock = 0.22;
    gainMartialExp(3);
    const skName = getActiveSkillName(1);
    const fxCol = getRealmFxColor(vfx, m, isAwk || isJin);
    const jinPowerMult = isJin ? 1.25 : 1.0;
    sound.playSlash(3); sound.speakSkill(skName);
    triggerShake(5, 0.14);
    slashes.push({ x: player.x, y: player.y, angle: player.angle, range: 135, arc: Math.PI * 0.42, step: 3, isHigh: vfx.tier >= 4 || isAwk || isJin, martialId: m.iconId || m.id, fxStyle: m.fxStyle, isAwk: isAwk || isJin, vfxTier: vfx.tier, qiStage: vfx.qiStage, vfxScale: vfx.scale, vfxAlpha: vfx.alpha, color: fxCol, life: 0.24, maxLife: 0.24 });
    if (target && target.hp > 0) {
      const isCrit = Math.random() < gear.critChance + 0.15;
      const dmgMult = (1 + mTier * 0.14) * (m.atkMult || 1.0) * vfx.powerMult * jinPowerMult;
      const dmg = Math.round((spec.DMG_PER_TICK * dmgMult + gear.bonusAtk * 1.9 * vfx.powerMult * jinPowerMult) * (isCrit ? 1.5 : 1));
      damageEnemy(target, dmg, player.angle, isCrit, 220, 0.45);
      spawnParticles(target.x, target.y, fxCol, 14, 240);
      if (m.isPoison) {
        target.poisonTimer = 4.0; target.poisonTick = 0.45;
        target.poisonDmg = Math.round((14 + gear.bonusAtk * 0.45 + mTier * 7) * vfx.powerMult * jinPowerMult);
        spawnFloatingText(target.x, target.y - 26, '맹독 침투!', '#20c997', 14);
      }
      spawnFloatingText(player.x, player.y - 24, `${skName}!`, fxCol, 17);
    } else {
      spawnFloatingText(player.x, player.y - 24, `${skName} (단일 일격)`, fxCol, 16);
    }
    advanceTutorial('Q');
  }

  function resolvePropAndArenaCollision(entity) {
    for (const prop of worldProps) {
      if (!prop.colR) continue;
      const dx = entity.x - prop.x, dy = entity.y - prop.y, dist = Math.hypot(dx, dy), minDist = entity.radius + prop.colR;
      if (dist > 0 && dist < minDist) {
        entity.x = prop.x + (dx / dist) * minDist;
        entity.y = prop.y + (dy / dist) * minDist;
      } else if (dist === 0) {
        entity.y = prop.y + minDist;
      }
    }
    const eDist = Math.hypot(entity.x, entity.y);
    if (eDist > CONFIG.ARENA_RADIUS - entity.radius) {
      const a = Math.atan2(entity.y, entity.x);
      entity.x = Math.cos(a) * (CONFIG.ARENA_RADIUS - entity.radius);
      entity.y = Math.sin(a) * (CONFIG.ARENA_RADIUS - entity.radius);
    }
  }

  function getRealmFxColor(vfx, m, isAwk) {
    if (vfx.tier <= 2) return vfx.qiColor; // 삼류·이류·일류: 검기 미발현 (강철/바람)
    if (vfx.tier === 3) return vfx.qiColor; // 절정: 푸르스름한 검기 응축
    if (vfx.tier === 4) return vfx.qiColor; // 초절정: 완벽한 푸른 검기
    return (isAwk && m.trueColor) ? m.trueColor : (vfx.tier >= 7 ? (m.trueColor || m.fxColor || vfx.qiColor) : (m.fxColor || vfx.qiColor));
  }

  function executeWhirlwindTick() {
    const spec = CONFIG.PLAYER.SKILLS.WHIRLWIND, gear = getGearStats(), mTier = getMartialTier();
    const m = getCurrentMartial(), isJin = isJinMartial(m), isAwk = player.awakened && isHighestMartial(m), vfx = getRealmVfxLevel();
    const fxCol = getRealmFxColor(vfx, m, isAwk || isJin);
    const jinRangeMult = isJin ? 1.16 : 1.0;
    const jinPowerMult = isJin ? 1.25 : 1.0;
    const effRadius = spec.RADIUS * (0.72 + Math.min(vfx.tier, 6) * 0.08) * (m.arcMult ? Math.min(1.18, m.arcMult) : 1.0) * jinRangeMult;
    sound.playWhirlTick(); triggerShake(vfx.tier >= 4 ? 5 : 2.5, 0.08);
    slashes.push({ x: player.x, y: player.y, angle: player.whirlSpinAngle, range: effRadius, arc: Math.PI * 1.85, step: vfx.tier >= 4 ? 3 : 2, isHigh: vfx.tier >= 4 || isAwk || isJin, martialId: m.iconId || m.id, fxStyle: m.fxStyle, isAwk: isAwk || isJin, vfxTier: vfx.tier, qiStage: vfx.qiStage, vfxScale: vfx.scale * jinRangeMult, vfxAlpha: vfx.alpha, color: fxCol, life: 0.16, maxLife: 0.16 });
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - player.x, dy = e.y - player.y, dist = Math.hypot(dx, dy);
      if (dist > 45 && dist <= spec.PULL_RADIUS * (vfx.tier >= 4 ? 1.2 : 0.95) * jinRangeMult + e.radius) { const pullAngle = Math.atan2(-dy, -dx); e.vx += Math.cos(pullAngle) * spec.PULL_FORCE; e.vy += Math.sin(pullAngle) * spec.PULL_FORCE; }
      if (dist <= effRadius + e.radius) {
        const isCrit = Math.random() < gear.critChance;
        const dmgMult = (1 + mTier * 0.12) * (m.atkMult || 1.0) * vfx.powerMult * jinPowerMult;
        damageEnemy(e, Math.round((spec.DMG_PER_TICK * dmgMult + Math.round(gear.bonusAtk * 0.65 * vfx.powerMult * jinPowerMult)) * (isCrit ? 1.5 : 1)), Math.atan2(dy, dx), isCrit, 0, mTier >= 2 ? 0.1 : 0.06);
      }
    }
  }

  function tryRiftSlam(isMobileAutoAim = false) {
    if (!state.running || state.invOpen || player.slamCooldown > 0) return;
    if (isSkillBusy()) { queueSkill('SLAM', isMobileAutoAim); return; }
    const spec = CONFIG.PLAYER.SKILLS.RIFT_SLAM;
    if (player.stamina < spec.COST) { spawnFloatingText(player.x, player.y, '내공 부족!', '#cc5de8', 14); return; }
    const nearEnemy = findNearestEnemy(340);
    if (isMobileAutoAim || !mouse.active) { if (nearEnemy) player.angle = Math.atan2(nearEnemy.y - player.y, nearEnemy.x - player.x); }
    else { player.angle = Math.atan2((mouse.y - height / 2 + state.camera.y) / CONFIG.ISO_SCALE_Y - player.y, mouse.x - width / 2 + state.camera.x - player.x); }
    player.stamina -= spec.COST; player.slamCastTimer = spec.CAST_DELAY; player.slamCooldown = spec.COOLDOWN * getGearStats().cdMult; player.invulnTimer = spec.CAST_DELAY + 0.18;
    gainMartialExp(3);
    const tx = player.x + Math.cos(player.angle) * spec.LEAP_DIST, ty = player.y + Math.sin(player.angle) * spec.LEAP_DIST, d = Math.hypot(tx, ty);
    if (d > CONFIG.ARENA_RADIUS - player.radius) { const a = Math.atan2(ty, tx); player.slamTargetX = Math.cos(a) * (CONFIG.ARENA_RADIUS - player.radius); player.slamTargetY = Math.sin(a) * (CONFIG.ARENA_RADIUS - player.radius); }
    else { player.slamTargetX = tx; player.slamTargetY = ty; }
    const skName = getActiveSkillName(2);
    sound.playDash(); sound.speakSkill(skName); spawnFloatingText(player.x, player.y - 20, `${skName}!`, getCurrentMartial().fxColor || '#ffe066', 18);
    advanceTutorial('E');
  }

  function executeRiftSlamImpact() {
    const spec = CONFIG.PLAYER.SKILLS.RIFT_SLAM, gear = getGearStats(), mTier = getMartialTier();
    const m = getCurrentMartial(), isJin = isJinMartial(m), isAwk = player.awakened && isHighestMartial(m), vfx = getRealmVfxLevel();
    const fxCol = getRealmFxColor(vfx, m, isAwk || isJin);
    const jinRangeMult = isJin ? 1.16 : 1.0;
    const jinPowerMult = isJin ? 1.25 : 1.0;
    const durBonus = vfx.tier >= 7 ? 0.18 : 0;
    const effRadius = spec.RADIUS * (0.74 + Math.min(vfx.tier, 6) * 0.08) * (m.kind === '도법' ? 1.12 : 1.0) * jinRangeMult;
    const fLower = state.faction.key.toLowerCase();
    player.x = player.slamTargetX; player.y = player.slamTargetY; player.z = 0; player.vx = 0; player.vy = 0; player.swingAnim = 0.28; player.swingMax = 0.28; player.swingDir = 1; player.skillCastLock = 0.28;
    resolvePropAndArenaCollision(player);
    sound.playSlamExplosion(); state.hitstop = 0.065; triggerShake(6 + vfx.tier * 2.5, 0.25);
    const mKey = m.iconId || m.id;
    const slamKey = (spriteAssets.vfx && spriteAssets.vfx[`slam_${mKey}`]) ? `slam_${mKey}` : `slam_${fLower}`;
    groundBursts.push({ x: player.x, y: player.y, vfxKey: slamKey, martialId: mKey, fxStyle: m.fxStyle, color: fxCol, isAwk: isAwk || isJin, vfxTier: vfx.tier, qiStage: vfx.qiStage, vfxAlpha: vfx.alpha, scale: vfx.scale * 1.02 * jinRangeMult, life: 0.45 + durBonus, maxLife: 0.45 + durBonus });
    shockwaves.push({ x: player.x, y: player.y, maxR: effRadius, life: 0.36 + durBonus, maxLife: 0.36 + durBonus, color: fxCol });
    if (vfx.tier >= 5 || isAwk || isJin) shockwaves.push({ x: player.x, y: player.y, maxR: effRadius * 0.72, life: 0.3 + durBonus, maxLife: 0.3 + durBonus, color: '#ffe066' });
    const crackCount = vfx.tier <= 2 ? 4 : (4 + Math.min(vfx.tier, 5) * 2);
    const crackLines = [];
    for (let i = 0; i < crackCount; i++) { const a = (Math.PI * 2 / crackCount) * i + (Math.random() - 0.5) * 0.3; crackLines.push({ angle: a, len: effRadius * (0.65 + Math.random() * 0.35) }); }
    riftCracks.push({ x: player.x, y: player.y, lines: crackLines, color: fxCol, life: 2.2, maxLife: 2.2 });
    if (riftCracks.length > 8) riftCracks.shift();
    spawnParticles(player.x, player.y, fxCol, 4 + vfx.pCount * 2, 180 + vfx.tier * 35);
    if (vfx.tier >= 5) spawnParticles(player.x, player.y, '#fcc419', 6 + vfx.tier * 2, 260);
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - player.x, dy = e.y - player.y, dist = Math.hypot(dx, dy);
      let angleDiff = Math.atan2(dy, dx) - player.angle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2; while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      if (dist <= effRadius + e.radius && (dist < 68 || Math.abs(angleDiff) <= Math.PI * 0.45)) {
        const dmg = Math.round((((spec.DMG * (1 + mTier * 0.14)) + gear.bonusAtk * 2.0) * (m.atkMult || 1.0)) * vfx.powerMult * jinPowerMult);
        damageEnemy(e, dmg, dist > 1 ? Math.atan2(dy, dx) : player.angle, true, 260, spec.STUN_DURATION + (vfx.tier >= 7 ? 0.35 : 0));
        if (m.isPoison || state.faction.key === 'SAPA') {
          e.poisonTimer = 3.8; e.poisonTick = 0.45; e.poisonDmg = Math.round((12 + gear.bonusAtk * 0.38 + mTier * 6) * vfx.powerMult * jinPowerMult);
          spawnFloatingText(e.x, e.y - 26, '흑살 맹독!', '#20c997', 14);
        } else {
          spawnFloatingText(e.x, e.y - 26, vfx.tier >= 5 ? '검강 파열!' : (vfx.tier >= 3 ? '검기 진동!' : '근접 일섬!'), fxCol, 14);
        }
      }
    }
  }

  function trySwordWave(isMobileAutoAim = false) {
    if (!state.running || state.invOpen || player.waveCooldown > 0) return;
    if (player.realmIdx < 5) {
      if (!isMobileAutoAim) spawnFloatingText(player.x, player.y - 24, '🔒 화경(초절정 이상) 도달 시 해금!', '#adb5bd', 15);
      return;
    }
    if (isSkillBusy()) { queueSkill('WAVE', isMobileAutoAim); return; }
    const spec = CONFIG.PLAYER.SKILLS.SWORD_WAVE, mTier = getMartialTier();
    const m = getCurrentMartial(), isJin = isJinMartial(m), isAwk = player.awakened && isHighestMartial(m), vfx = getRealmVfxLevel();
    const fxCol = getRealmFxColor(vfx, m, isAwk || isJin);
    const jinRangeMult = isJin ? 1.16 : 1.0;
    const jinPowerMult = isJin ? 1.25 : 1.0;
    const lifeBonus = vfx.tier >= 7 ? 0.30 : 0; // 생사경: 타격/비행 지속 시간 연장
    if (player.stamina < spec.COST) { spawnFloatingText(player.x, player.y, '내공 부족!', '#74c0fc', 14); return; }
    const nearEnemy = findNearestEnemy(380);
    if (isMobileAutoAim || !mouse.active) { if (nearEnemy) player.angle = Math.atan2(nearEnemy.y - player.y, nearEnemy.x - player.x); }
    else { player.angle = Math.atan2((mouse.y - height / 2 + state.camera.y) / CONFIG.ISO_SCALE_Y - player.y, mouse.x - width / 2 + state.camera.x - player.x); }
    player.stamina -= spec.COST;
    player.waveCooldown = spec.COOLDOWN * getGearStats().cdMult;
    player.swingAnim = 0.30;
    player.swingMax = 0.30;
    player.skillCastLock = 0.28;
    gainMartialExp(3);
    const skName = getActiveSkillName(3);
    sound.playSlash(3); sound.speakSkill(skName);
    triggerShake(3 + vfx.tier * 1.2, 0.14);
    spawnFloatingText(player.x, player.y - 22, `${skName}!`, fxCol, 17);
    advanceTutorial('F');
    const offsets = vfx.tier <= 2 ? [0] : (vfx.tier === 3 ? [-0.10, 0.10] : (vfx.tier === 4 ? [-0.18, 0, 0.18] : [-0.32, -0.16, 0, 0.16, 0.32]));
    const fLower = state.faction.key.toLowerCase();
    offsets.forEach(offset => {
      const ang = player.angle + offset;
      projectiles.push({
        x: player.x + Math.cos(ang) * 24,
        y: player.y + Math.sin(ang) * 24,
        vx: Math.cos(ang) * spec.SPEED * (0.86 + Math.min(vfx.tier, 6) * 0.06),
        vy: Math.sin(ang) * spec.SPEED * (0.86 + Math.min(vfx.tier, 6) * 0.06),
        angle: ang,
        radius: spec.RADIUS * vfx.scale * jinRangeMult,
        life: spec.LIFE + lifeBonus,
        maxLife: spec.LIFE + lifeBonus,
        color: fxCol,
        vfxKey: `wave_${fLower}`,
        martialId: m.iconId || m.id,
        fxStyle: m.fxStyle,
        vfxTier: vfx.tier,
        qiStage: vfx.qiStage,
        vfxScale: vfx.scale * jinRangeMult,
        vfxAlpha: vfx.alpha,
        powerMult: vfx.powerMult * jinPowerMult,
        isAwk: isAwk || isJin,
        isHigh: vfx.tier >= 4 || isAwk || isJin,
        hitIds: new Set()
      });
    });
  }

  function trySwordDomain() {
    if (!state.running || state.invOpen || player.domainCooldown > 0) return;
    if (player.realmIdx < 5) {
      spawnFloatingText(player.x, player.y - 24, '🔒 화경(초절정 이상) 도달 시 해금!', '#adb5bd', 15);
      return;
    }
    if (isSkillBusy()) { queueSkill('DOMAIN'); return; }
    const spec = CONFIG.PLAYER.SKILLS.SWORD_DOMAIN, mTier = getMartialTier();
    const m = getCurrentMartial(), isJin = isJinMartial(m), isAwk = player.awakened && isHighestMartial(m), vfx = getRealmVfxLevel();
    const fxCol = getRealmFxColor(vfx, m, isAwk || isJin);
    const jinRangeMult = isJin ? 1.16 : 1.0;
    if (player.stamina < spec.COST) { spawnFloatingText(player.x, player.y, '내공 부족!', '#fcc419', 14); return; }
    const durBonus = (mTier >= 3 ? 0.8 : 0) + (vfx.tier >= 7 ? 1.0 : 0); // 생사경: 타격 지속 시간 연장
    player.stamina -= spec.COST;
    player.domainTimer = spec.DURATION + durBonus;
    player.domainTickTimer = 0;
    player.domainCooldown = spec.COOLDOWN * getGearStats().cdMult;
    player.skillCastLock = 0.30;
    player.invulnTimer = Math.max(player.invulnTimer, 0.9);
    gainMartialExp(4);
    const skName = getActiveSkillName(4);
    sound.playBreakthrough(); sound.speakSkill(skName);
    triggerShake(4 + vfx.tier * 1.2, 0.25);
    shockwaves.push({ x: player.x, y: player.y, maxR: spec.RADIUS * (0.74 + Math.min(vfx.tier, 6) * 0.08) * jinRangeMult, life: 0.45, maxLife: 0.45, color: fxCol });
    spawnFloatingText(player.x, player.y - 26, `${skName}!`, fxCol, 20);
    advanceTutorial('V');
  }

  function executeDomainTick() {
    const spec = CONFIG.PLAYER.SKILLS.SWORD_DOMAIN, gear = getGearStats(), mTier = getMartialTier();
    const m = getCurrentMartial(), isJin = isJinMartial(m), isAwk = player.awakened && isHighestMartial(m), vfx = getRealmVfxLevel();
    const fxCol = getRealmFxColor(vfx, m, isAwk || isJin);
    const jinRangeMult = isJin ? 1.16 : 1.0;
    const jinPowerMult = isJin ? 1.25 : 1.0;
    const effRadius = spec.RADIUS * (0.74 + Math.min(vfx.tier, 6) * 0.08) * jinRangeMult;
    const healMult = state.faction.key === 'JEONGPA' ? 1.35 : 1.0;
    player.hp = Math.min(player.maxHp, player.hp + Math.round(spec.HEAL_PER_TICK * healMult * (1 + mTier * 0.12) * Math.max(0.85, vfx.powerMult * 0.75)));
    shockwaves.push({ x: player.x, y: player.y, maxR: effRadius * 0.9, life: 0.28, maxLife: 0.28, color: fxCol });
    sound.playWhirlTick();
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - player.x, dy = e.y - player.y, dist = Math.hypot(dx, dy);
      if (dist <= effRadius + e.radius) {
        const isCrit = Math.random() < (gear.critChance + (state.faction.key === 'SAPA' ? 0.12 : 0));
        const dmgMult = (state.faction.key === 'CHEONMA' ? 1.2 : 1.0) * (1 + mTier * 0.12) * vfx.powerMult * jinPowerMult;
        damageEnemy(e, Math.round((spec.DMG_PER_TICK * dmgMult + gear.bonusAtk * 0.85 * vfx.powerMult * jinPowerMult) * (isCrit ? 1.5 : 1)), Math.atan2(dy, dx), isCrit, 65, 0.22);
        if (m.isPoison) {
          e.poisonTimer = 4.0;
          e.poisonTick = e.poisonTick > 0 ? e.poisonTick : 0.45;
          e.poisonDmg = Math.round((14 + gear.bonusAtk * 0.42 + mTier * 6) * vfx.powerMult * jinPowerMult);
        }
      }
    }
  }

  function tryAttack(isMobileAutoAim = false) {
    if (!state.running || state.invOpen || state.martialOpen || player.attackCooldown > 0 || isSkillBusy()) return;
    const nearEnemy = findNearestEnemy(240);
    if (isMobileAutoAim || !mouse.active) { if (nearEnemy) player.angle = Math.atan2(nearEnemy.y - player.y, nearEnemy.x - player.x); }
    else { player.angle = Math.atan2((mouse.y - height / 2 + state.camera.y) / CONFIG.ISO_SCALE_Y - player.y, mouse.x - width / 2 + state.camera.x - player.x); }
    player.comboStep = (player.comboWindow > 0 && player.comboStep < 3) ? player.comboStep + 1 : 1;
    const atk = CONFIG.PLAYER.ATTACKS[player.comboStep - 1], gear = getGearStats(), mTier = getMartialTier();
    const m = getCurrentMartial(), isJin = isJinMartial(m), isAwk = player.awakened && isHighestMartial(m), vfx = getRealmVfxLevel();
    const jinRangeMult = isJin ? 1.16 : 1.0;
    const jinPowerMult = isJin ? 1.25 : 1.0;
    const swingDur = Math.max(0.24, atk.cd * (player.realmIdx >= 5 ? 0.88 : 1.05));
    const isHighSlash = vfx.tier >= 4 || isAwk || isJin;
    const effRange = atk.range * (0.82 + Math.min(vfx.tier, 6) * 0.06) * (player.realmIdx >= 3 ? 1.15 : 1.0) * (isAwk ? 1.12 : 1.0) * jinRangeMult;
    const effArc = atk.arc * (m.arcMult || 1.0);
    player.attackCooldown = atk.cd * (player.realmIdx >= 5 ? 0.82 : 1.0) * gear.cdMult; player.comboWindow = CONFIG.PLAYER.COMBO_RESET_TIME; player.swingAnim = swingDur; player.swingMax = swingDur; player.swingDir = player.comboStep === 2 ? -1 : 1;
    player.renderAngle = player.angle;
    sound.playSlash(player.comboStep);
    if (Math.random() < (player.comboStep === 3 ? 0.45 : 0.22)) sound.playKiai();
    const fxCol = getRealmFxColor(vfx, m, isAwk);
    slashes.push({ x: player.x, y: player.y, angle: player.angle, range: effRange, arc: effArc, step: player.comboStep, isHigh: isHighSlash, martialId: m.iconId || m.id, fxStyle: m.fxStyle, isAwk, vfxTier: vfx.tier, qiStage: vfx.qiStage, vfxScale: vfx.scale, vfxAlpha: vfx.alpha, color: fxCol, life: 0.24, maxLife: 0.24 });

    if (vfx.pCount > 0) {
      const pCount = isAwk ? vfx.pCount + 3 : vfx.pCount;
      for (let pi = 0; pi < pCount; pi++) {
        const pa = player.angle + (Math.random() - 0.5) * effArc * 0.85;
        const spd = 110 + Math.random() * (110 + vfx.tier * 22);
        particles.push({ x: player.x + Math.cos(pa) * 28, y: player.y + Math.sin(pa) * 28, vx: Math.cos(pa) * spd, vy: Math.sin(pa) * spd, size: 1.8 + Math.min(vfx.tier, 6) * 0.45, color: fxCol, life: 0.26 + vfx.tier * 0.02, maxLife: 0.26 + vfx.tier * 0.02 });
      }
    }

    let hitAny = false, maxHitstop = 0;
    const stepBonusMult = (player.comboStep === 3 ? 1.5 : (player.comboStep === 2 ? 1.15 : 1.0)) * (1 + mTier * 0.08);
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - player.x, dy = e.y - player.y, dist = Math.hypot(dx, dy);
      if (dist <= effRange + e.radius) {
        let diff = Math.atan2(dy, dx) - player.angle;
        while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= effArc * 0.55 || dist < 48) {
          hitAny = true;
          const isCrit = player.comboStep === 3 || Math.random() < gear.critChance;
          damageEnemy(e, Math.round(((atk.dmg + Math.round(gear.bonusAtk * stepBonusMult)) * vfx.powerMult) * (isCrit ? 1.5 : 1)), player.angle, isCrit, player.comboStep === 3 ? 280 : 140, 0.18);
          maxHitstop = Math.max(maxHitstop, atk.hitstop);
        }
      }
    }
    for (const p of worldProps) {
      if (p.kind !== 'DUMMY') continue;
      const dx = p.x - player.x, dy = p.y - player.y, dist = Math.hypot(dx, dy);
      if (dist <= effRange + p.colR) {
        let diff = Math.atan2(dy, dx) - player.angle;
        while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= effArc * 0.6 || dist < 52) {
          hitAny = true;
          sound.playHit(false);
          spawnParticles(p.x, p.y - 16, state.faction.themeColor, 8, 170);
          spawnFloatingText(p.x, p.y - 36, '목인장 타격!', '#ffd8a8', 14);
        }
      }
    }
    if (hitAny) { state.hitstop = Math.max(state.hitstop || 0, maxHitstop + 0.012); }
    advanceTutorial('ATTACK');
  }

  function damageEnemy(e, amount, knockAngle, isCrit, knockForce, stunDur = 0.18) {
    e.hp -= amount; e.hitFlash = 0.16; e.hitCrit = !!isCrit; e.stunTimer = Math.max(e.stunTimer, stunDur);
    if (e.aiState === 'IDLE' || e.aiState === 'RETURN') e.aiState = 'CHASE';
    if (stunDur > 0.3 && e.aiState === 'WINDUP') e.aiState = 'CHASE';
    // 마주보고 밀림 없이 맞서 싸우도록 피격 시 뒤로 밀어내지 않고 제자리 고정
    e.vx = 0; e.vy = 0;
    // 수치 텍스트 대신 적 몸통에 평타(흰색)/회심(붉은색) 타격 플래시·스파크만 간결하게 표시
    const hitX = e.x;
    const hitY = e.y - 16;
    const hitCol = isCrit ? '#ff3b3b' : '#ffffff';
    state.combo += 1; state.comboTimer = 3.2; sound.playHit(isCrit);
    spawnParticles(hitX, hitY, hitCol, isCrit ? 7 : 4, isCrit ? 150 : 110);
    shockwaves.push({ x: hitX, y: hitY, maxR: isCrit ? 26 : 18, life: 0.12, maxLife: 0.12, color: hitCol });
    e.renderAngle = Math.atan2(player.y - e.y, player.x - e.x);
    if (e.hp > 0 && WILD_CREATURES[e.type]?.isBoss && !e.enraged && e.hp <= e.maxHp * 0.5) {
      e.enraged = true;
      e.speed *= 1.18;
      e.dmg = Math.round(e.dmg * 1.25);
      shockwaves.push({ x: e.x, y: e.y, maxR: 160, life: 0.45, maxLife: 0.45, color: '#ff3b3b' });
      spawnParticles(e.x, e.y, '#ff4d4d', 24, 260);
      spawnFloatingText(e.x, e.y - 42, '🔥 광폭화 (2페이즈)!', '#ff6b6b', 20);
      sound.playSlamExplosion();
      triggerShake(10, 0.25);
    }
    if (e.hp <= 0) {
      const gear = getGearStats();
      const zone = getCurrentZone();
      const isBoss = !!WILD_CREATURES[e.type]?.isBoss;
      state.kills += 1;
      if (isBoss) {
        player.bossKills = (player.bossKills || 0) + 1;
        spawnFloatingText(e.x, e.y - 46, `⚔️ 보스 토벌! (누적 ${player.bossKills}회)`, '#ffe066', 20);
      }
      player.exp += Math.round(e.expReward * zone.expMult);
      player.silver = (player.silver || 0) + Math.round((8 + e.tier * 9) * (zone.silverMult || zone.expMult));
      if (isBoss) player.stones = (player.stones || 0) + 3;
      else if (e.tier >= 4 || Math.random() < 0.22) player.stones = (player.stones || 0) + 1;
      if (!player.warMats) player.warMats = { scrolls: 0, seals: 0, bloodJade: 0 };
      const md = (CONFIG.JEONGSA && CONFIG.JEONGSA.MATERIAL_DROPS) || { SCROLL_MIN_TIER: 3, SCROLL_CHANCE: 0.02, SEAL_BOSS_CHANCE: 1.0, BLOOD_JADE_SANCTUM_CHANCE: 0.20 };
      if (isBoss && Math.random() < md.SEAL_BOSS_CHANCE) {
        player.warMats.seals = (player.warMats.seals || 0) + 1;
        spawnFloatingText(e.x, e.y - 68, '📜 문파 인장 +1', '#ffd43b', 16);
      }
      if (e.type === 'SANCTUM_BOSS' && Math.random() < md.BLOOD_JADE_SANCTUM_CHANCE) {
        player.warMats.bloodJade = (player.warMats.bloodJade || 0) + 1;
        spawnFloatingText(e.x, e.y - 88, '🩸 혈옥 +1', '#ff6b6b', 17);
      } else if (e.tier >= md.SCROLL_MIN_TIER && Math.random() < md.SCROLL_CHANCE) {
        player.warMats.scrolls = (player.warMats.scrolls || 0) + 1;
        spawnFloatingText(e.x, e.y - 54, '✉️ 전서 조각 +1', '#74c0fc', 15);
      }
      checkAchievements();
      advanceTutorial('KILL');
      if (window.MuContent && typeof window.MuContent.onEvent === 'function') {
        window.MuContent.onEvent('KILL');
        if (isBoss || e.tier >= 4) window.MuContent.onEvent('BOSS_KILL');
      }
      gainMartialExp(e.tier * 12);
      if (player.realmIdx >= 8 && !player.awakened && e.tier >= 3 && player.enlightenmentKills < 3) {
        player.enlightenmentKills += 1;
        spawnFloatingText(player.x, player.y - 60, `🌟 생사경 깨달음 시련 (${player.enlightenmentKills}/3)`, '#ffe066', 16);
      }
      player.hp = Math.min(player.maxHp, player.hp + gear.leechHp);
      groundDecals.push({ x: e.x, y: e.y, r: e.radius * 0.95, alpha: 0.35 }); if (groundDecals.length > 40) groundDecals.shift();
      spawnParticles(e.x, e.y, '#c92a2a', 14, 240); spawnLootDrop(e.x, e.y, e.tier, isBoss);
      if (Math.random() < 0.25 && player.potions < 5) player.potions += 1;
      const curQuest = state.faction.quests[player.questIdx];
      if (curQuest && state.kills >= curQuest.targetKills && player.questIdx < state.faction.quests.length - 1) {
        const bonusExp = 40 + player.questIdx * 35;
        player.exp += bonusExp;
        player.questIdx += 1;
        sound.playLoot(true);
        spawnFloatingText(player.x, player.y - 46, `📜 임무 달성! 수련도 +${bonusExp}`, '#74c0fc', 18);
      }
      checkTrialProgress();
      if (player.exp >= player.nextExp && player.realmIdx < 7 && !player.canBreakthrough) {
        player.canBreakthrough = true; document.getElementById('btnBreakthrough').style.display = 'block';
        spawnFloatingText(player.x, player.y - 34, '⚡ 내공 충만! 경지 돌파 가능!', '#ffe066', 19);
      }
    }
  }

  function spawnWildCreature(typeKey, optX, optY) {
    const spec = WILD_CREATURES[typeKey];
    if (!spec) return;
    let sx, sy;
    if (typeof optX === 'number' && typeof optY === 'number') {
      const lim = CONFIG.ARENA_RADIUS - 140;
      const d = Math.hypot(optX, optY);
      if (d > lim) { sx = (optX / d) * lim; sy = (optY / d) * lim; }
      else { sx = optX; sy = optY; }
    } else if (spec.isBoss) {
      sx = CONFIG.MINI_BOSS_SPAWN.x * (typeKey === 'CANYON_BOSS' ? 0.85 : (typeKey === 'SANCTUM_BOSS' ? 0.72 : 1.0));
      sy = CONFIG.MINI_BOSS_SPAWN.y * (typeKey === 'CANYON_BOSS' ? -0.75 : (typeKey === 'SANCTUM_BOSS' ? 0.65 : 1.0));
    } else {
      const sz = CONFIG.SAFE_ZONE || { x: 0, y: -70, radius: 340 };
      const isStrong = typeKey === 'ALPHA_WOLF' || spec.tier >= 4;
      const angle = Math.random() * Math.PI * 2;
      const minD = Math.max(sz.radius + (isStrong ? 420 : 260), isStrong ? 760 : 600);
      const maxD = CONFIG.ARENA_RADIUS - 140;
      const dist = Math.sqrt(minD * minD + Math.random() * Math.max(10000, maxD * maxD - minD * minD));
      sx = sz.x + Math.cos(angle) * dist;
      sy = sz.y + Math.sin(angle) * dist;
    }
    const initAng = Math.random() * Math.PI * 2;
    enemies.push({ type: typeKey, name: spec.name, tier: spec.tier, x: sx, y: sy, homeX: sx, homeY: sy, vx: 0, vy: 0, angle: initAng, renderAngle: initAng, radius: spec.radius, hp: spec.hp, maxHp: spec.hp, speed: spec.speed, dmg: spec.dmg, expReward: spec.exp, aggroRange: spec.aggroRange, leashRange: spec.leashRange, attackRange: spec.attackRange, aiState: 'IDLE', aiTimer: 1 + Math.random() * 2, attackAngle: 0, hitFlash: 0, stunTimer: 0, animPhase: Math.random() * 6, walkPhase: Math.random() * 4, moveBlend: 0, bossPattern: 0, enraged: false, attackAnimTimer: 0 });
  }

  function updateLootDrops(dt) {
    for (let i = lootDrops.length - 1; i >= 0; i--) {
      const drop = lootDrops[i]; drop.bobPhase += dt * 4.5;
      drop.x += (drop.tx - drop.x) * Math.min(1, dt * 8); drop.y += (drop.ty - drop.y) * Math.min(1, dt * 8);
      const dx = player.x - drop.x, dy = player.y - drop.y, dist = Math.hypot(dx, dy);
      if (dist < 190 && dist > 1) { const pull = 460 * (1 - dist / 190) + 180; drop.x += (dx / dist) * pull * dt; drop.y += (dy / dist) * pull * dt; drop.tx = drop.x; drop.ty = drop.y; }
      if (dist <= 34) {
        if (player.inventory.length < 24) {
          player.inventory.push(drop.item); player.unseenLootCount += 1;
          sound.playLoot(drop.item.rarity.key === 'EPIC' || drop.item.rarity.key === 'LEGEND');
          showLootToast(drop.item);
          if (state.autoHunt) {
            autoEquipBest();
            if (player.inventory.length >= 20) salvageAllItems(userSettings.autoSalvageMaxRarity);
          }
          if (state.invOpen) renderInventoryUI();
        } else player.hp = Math.min(player.maxHp, player.hp + 15);
        lootDrops.splice(i, 1);
      }
    }
  }

  function updateEnemies(dt) {
    const curZone = getCurrentZone();
    if (curZone.isArena) {
      if (enemies.filter(e => e.hp > 0).length === 0) {
        if ((player.arenaNextTimer || 0) <= 0) {
          const w = player.arenaWave || 1;
          player.bestArenaWave = Math.max(player.bestArenaWave || 0, w);
          const rewSilver = 60 + w * 25;
          const rewStones = 1 + (w % 2 === 0 ? 1 : 0);
          const rewExp = 180 + w * 70;
          player.silver = (player.silver || 0) + rewSilver;
          player.stones = (player.stones || 0) + rewStones;
          player.exp += rewExp;
          if (player.exp >= player.nextExp && player.realmIdx < 7 && !player.canBreakthrough) {
            player.canBreakthrough = true;
            const btBtn = document.getElementById('btnBreakthrough');
            if (btBtn) btBtn.style.display = 'block';
          }
          sound.playQuestComplete();
          spawnFloatingText(player.x, player.y - 54, `🏆 ${w}관문 돌파! +🪙${rewSilver} · +💎${rewStones}`, '#fcc419', 17);
          player.arenaWave = w + 1;
          player.arenaNextTimer = 1.6;
          checkAchievements();
          updateHUD(true);
          saveGame(false);
        } else {
          player.arenaNextTimer -= dt;
          if (player.arenaNextTimer <= 0) {
            spawnArenaWave(player.arenaWave || 1);
            updateHUD(true);
          }
        }
      }
    } else {
      const targetCounts = curZone.spawnCounts;
      for (const [tKey, count] of Object.entries(targetCounts)) {
        const sp = WILD_CREATURES[tKey];
        const rate = sp?.isBoss ? 0.12 : (tKey === 'ALPHA_WOLF' || (sp && sp.tier >= 4) ? 0.45 : 2.4);
        if (enemies.filter(e => e.type === tKey && e.hp > 0).length < count && Math.random() < dt * rate) spawnWildCreature(tKey);
      }
    }
    const gear = getGearStats();
    const sz = CONFIG.SAFE_ZONE;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i]; if (e.hp <= 0) { enemies.splice(i, 1); continue; }
      e.animPhase += dt * 7; if (e.hitFlash > 0) e.hitFlash -= dt; if (e.attackAnimTimer > 0) e.attackAnimTimer -= dt;
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt; e.poisonTick = (e.poisonTick || 0) - dt;
        if (e.poisonTick <= 0) {
          e.poisonTick = 0.55;
          const pdmg = e.poisonDmg || 8;
          e.hp -= pdmg;
          spawnFloatingText(e.x, e.y - 16, `${pdmg}`, '#20c997', 13);
          spawnParticles(e.x, e.y, '#20c997', 4, 100);
          if (e.hp <= 0) { damageEnemy(e, 1, 0, false, 0, 0); continue; }
        }
      }
      if (e.stunTimer > 0) {
        e.stunTimer -= dt; e.x += e.vx * dt; e.y += e.vy * dt;
        const stunDamp = Math.pow(0.85, dt * 60);
        e.vx *= stunDamp; e.vy *= stunDamp;
        resolvePropAndArenaCollision(e);
        continue;
      }
      const dx = player.x - e.x, dy = player.y - e.y, distToPlayer = Math.hypot(dx, dy), distFromHome = Math.hypot(e.x - e.homeX, e.y - e.homeY), spec = WILD_CREATURES[e.type];
      const distSafe = Math.hypot(e.x - sz.x, e.y - sz.y);
      const playerInSafe = Math.hypot(player.x - sz.x, player.y - sz.y) < sz.radius;
      if (distSafe < sz.radius - 20) {
        const pushAng = Math.atan2(e.y - sz.y, e.x - sz.x);
        e.vx += Math.cos(pushAng) * e.speed * 1.4 * 6 * dt;
        e.vy += Math.sin(pushAng) * e.speed * 1.4 * 6 * dt;
        e.aiState = 'RETURN';
      } else if (e.aiState === 'IDLE') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) { e.aiTimer = 1.4 + Math.random() * 2.2; e.angle += (Math.random() - 0.5) * 2.4; e.vx += Math.cos(e.angle) * e.speed * 0.45; e.vy += Math.sin(e.angle) * e.speed * 0.45; }
        if (distFromHome > 55) { const backAng = Math.atan2(e.homeY - e.y, e.homeX - e.x); e.angle = backAng; e.vx += Math.cos(backAng) * e.speed * 0.4 * dt * 4; e.vy += Math.sin(backAng) * e.speed * 0.4 * dt * 4; }
        if (!playerInSafe && distToPlayer <= e.aggroRange) e.aiState = 'CHASE';
      } else if (e.aiState === 'CHASE') {
        if (playerInSafe || distFromHome > e.leashRange || distToPlayer > e.aggroRange * 1.95) e.aiState = 'RETURN';
        else {
          e.angle = Math.atan2(dy, dx);
          if (distToPlayer > e.attackRange * 0.88) {
            e.vx += Math.cos(e.angle) * e.speed * 6 * dt;
            e.vy += Math.sin(e.angle) * e.speed * 6 * dt;
          } else {
            e.aiState = 'WINDUP';
            e.aiTimer = spec.windup * (e.enraged ? 0.8 : 1.0);
            e.attackAngle = e.angle;
            if (spec.isBoss) e.bossPattern = (e.bossPattern + 1) % 3;
          }
        }
      } else if (e.aiState === 'RETURN') {
        const hdx = e.homeX - e.x, hdy = e.homeY - e.y, hdist = Math.hypot(hdx, hdy);
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);
        if (hdist < 24) { e.aiState = 'IDLE'; e.hp = e.maxHp; e.enraged = false; }
        else { e.angle = Math.atan2(hdy, hdx); e.vx += Math.cos(e.angle) * e.speed * 1.15 * 6 * dt; e.vy += Math.sin(e.angle) * e.speed * 1.15 * 6 * dt; }
      } else if (e.aiState === 'WINDUP') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          const isBoss = !!spec.isBoss;
          e.attackAnimTimer = 0.45;
          if (spec.ranged) {
            spawnEnemyProjectile(e.x, e.y, e.attackAngle, 290, e.dmg, spec.projColor || '#ff922b');
            e.aiState = 'RECOVER'; e.aiTimer = spec.recover;
          } else if (isBoss && e.bossPattern === 1) {
            // 부채꼴 / 전방위 탄막 패턴 (광폭화 시 탄환 수 증가)
            const shots = e.type === 'SANCTUM_BOSS' ? (e.enraged ? 8 : 5) : (e.enraged ? 5 : 3);
            if (shots >= 8) {
              for (let s = 0; s < shots; s++) {
                const ang = (Math.PI * 2 / shots) * s + e.attackAngle;
                spawnEnemyProjectile(e.x, e.y, ang, 285, Math.round(e.dmg * 0.9), spec.projColor);
              }
            } else {
              const spread = 0.28;
              for (let s = 0; s < shots; s++) {
                const offset = (s - (shots - 1) / 2) * spread;
                spawnEnemyProjectile(e.x, e.y, e.attackAngle + offset, 310, Math.round(e.dmg * 0.9), spec.projColor);
              }
            }
            spawnParticles(e.x, e.y, spec.projColor || '#ff6b6b', 12, 180);
            e.aiState = 'RECOVER'; e.aiTimer = spec.recover * (e.enraged ? 0.85 : 1.0);
          } else {
            const preDist = Math.hypot(player.x - e.x, player.y - e.y);
            const stopDist = player.radius + e.radius + 14;
            const lungeSpd = preDist <= stopDist + 16 ? 35 : ((isBoss && e.bossPattern === 0) ? 310 : 140);
            e.vx += Math.cos(e.attackAngle) * lungeSpd; e.vy += Math.sin(e.attackAngle) * lungeSpd;
            const aoeR = e.type === 'SANCTUM_BOSS' ? 168 : 138;
            if (isBoss && e.bossPattern === 2) {
              shockwaves.push({ x: e.x, y: e.y, maxR: aoeR, life: 0.35, maxLife: 0.35, color: spec.projColor || '#ff4d4d' });
              spawnParticles(e.x, e.y, spec.projColor || '#ff4d4d', 18, 220);
            }
            const hitDist = Math.hypot(player.x - e.x, player.y - e.y);
            let angleDiff = Math.atan2(player.y - e.y, player.x - e.x) - e.attackAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            const aoeHit = isBoss && e.bossPattern === 2 && hitDist <= aoeR + player.radius;
            if (aoeHit || (hitDist <= e.attackRange + player.radius && (Math.abs(angleDiff) < 1.1 || hitDist < 45))) {
              if (player.invulnTimer <= 0) {
                const dmgAmt = (isBoss && e.bossPattern === 2) ? Math.round(e.dmg * 1.25) : e.dmg;
                const mitigated = Math.max(1, dmgAmt - gear.defense);
                player.hp = Math.max(0, player.hp - mitigated);
                player.invulnTimer = 0.45; player.hitFlash = 0.22;
                const clashX = (e.x + player.x) * 0.5, clashY = (e.y + player.y) * 0.5 - 10;
                spawnParticles(clashX, clashY, '#ff6b6b', isBoss ? 14 : 9, 230);
                shockwaves.push({ x: clashX, y: clashY, maxR: isBoss ? 58 : 38, life: 0.18, maxLife: 0.18, color: '#ff6b6b' });
                state.hitstop = Math.max(state.hitstop || 0, isBoss ? 0.032 : 0.018);
                sound.playPlayerHurt();
                spawnFloatingText(player.x, player.y, `-${mitigated}`, '#ff6b6b', 19);
                if (player.hp <= 0) gameOver();
              } else spawnFloatingText(player.x, player.y, '신법 회피!', '#4dabf7', 15);
            }
            e.aiState = 'RECOVER'; e.aiTimer = spec.recover * (e.enraged ? 0.8 : 1.0);
          }
        }
      } else if (e.aiState === 'RECOVER') { e.aiTimer -= dt; if (e.aiTimer <= 0) e.aiState = 'CHASE'; }
      for (let j = 0; j < enemies.length; j++) {
        if (i === j) continue;
        const other = enemies[j], odx = e.x - other.x, ody = e.y - other.y, odist = Math.hypot(odx, ody), minDist = e.radius + other.radius;
        if (odist > 0 && odist < minDist) { const push = (minDist - odist) * 4; e.vx += (odx / odist) * push * dt * 15; e.vy += (ody / odist) * push * dt * 15; }
      }
      const curSpd = Math.hypot(e.vx, e.vy);
      if ((e.aiState === 'CHASE' || e.aiState === 'RETURN') && curSpd > e.speed * 1.15) { e.vx = (e.vx / curSpd) * e.speed * 1.15; e.vy = (e.vy / curSpd) * e.speed * 1.15; }
      e.x += e.vx * dt; e.y += e.vy * dt;
      // 주인공 ↔ 적 단단한 충돌 분리 (전투 중 주인공 위치/화면 고정, 적만 외곽으로 밀어냄)
      if (player.dashTimer <= 0 && player.slamCastTimer <= 0) {
        const cdx = e.x - player.x, cdy = e.y - player.y;
        const cdist = Math.hypot(cdx, cdy);
        const minC = player.radius + e.radius + 10;
        if (cdist < minC) {
          const nx = cdist > 0.001 ? cdx / cdist : Math.cos(e.angle || 0);
          const ny = cdist > 0.001 ? cdy / cdist : Math.sin(e.angle || 0);
          const overlap = minC - cdist;
          e.x += nx * overlap; e.y += ny * overlap;
          const eIn = e.vx * (-nx) + e.vy * (-ny);
          if (eIn > 0) { e.vx += nx * eIn; e.vy += ny * eIn; }
        }
      }
      const damp = Math.pow(0.88, dt * 60);
      e.vx *= damp; e.vy *= damp;
      resolvePropAndArenaCollision(e);
      const animSpd = Math.hypot(e.vx, e.vy);
      if (typeof e.renderAngle !== 'number') e.renderAngle = e.angle;
      e.renderAngle = lerpAngle(e.renderAngle, e.angle, Math.min(1, dt * 10));
      const wasMoving = !!e._isMovingSmooth;
      const nowMoving = wasMoving ? animSpd > 8 : animSpd > 16;
      e._isMovingSmooth = nowMoving;
      const mbTarget = nowMoving ? 1 : 0;
      e.moveBlend = (typeof e.moveBlend === 'number' ? e.moveBlend : 0) + (mbTarget - (typeof e.moveBlend === 'number' ? e.moveBlend : 0)) * Math.min(1, dt * 9);
      if (nowMoving) {
        const strideDiv = e.type === 'RABBIT' ? 28 : (spec.isBoss ? 44 : 38);
        e.walkPhase = (e.walkPhase || 0) + (animSpd * dt) / strideDiv;
      }
    }

    // 원거리 몬스터 & 보스 탄막 투사체 업데이트
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const p = enemyProjectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) { enemyProjectiles.splice(i, 1); continue; }
      if (Math.hypot(player.x - p.x, player.y - p.y) <= p.radius + player.radius) {
        if (player.invulnTimer <= 0) {
          const mitigated = Math.max(1, p.dmg - gear.defense);
          player.hp = Math.max(0, player.hp - mitigated);
          player.invulnTimer = 0.42;
          player.hitFlash = 0.18;
          sound.playPlayerHurt();
          triggerShake(6, 0.15);
          spawnFloatingText(player.x, player.y, `-${mitigated}`, '#ff8787', 17);
          spawnParticles(p.x, p.y, p.color, 8, 140);
          if (player.hp <= 0) gameOver();
        } else {
          spawnFloatingText(player.x, player.y, '신법 회피!', '#4dabf7', 14);
        }
        enemyProjectiles.splice(i, 1);
      }
    }
  }

  function updateAutoHunt(dt, gear) {
    if (!state.autoHunt || !state.running || state.invOpen) return;

    // 1. 자동 경지 돌파
    if (player.canBreakthrough && player.realmIdx < 7) {
      if ((player.realmIdx < 3 || isSimbeopMatched()) && (player.realmIdx !== 2 || has10StarBasicMartial())) {
        triggerBreakthrough();
        return;
      }
    }

    // 2. 자동 단약 회복 (설정된 HP 기준 이하)
    const potThreshold = Math.max(0.15, Math.min(0.95, (userSettings.autoPotionHp || 55) / 100));
    if (player.hp <= player.maxHp * potThreshold && player.potions > 0 && player.potionCooldown <= 0) {
      usePotion();
    }

    // 2.5. 자동 운기조식 (내공 25% 미만 → 90% 이상 회복될 때까지 착좌 운기조식)
    if (player.meditating) {
      if (player.stamina >= player.maxStamina * 0.90) {
        toggleMeditate(false, true);
        spawnFloatingText(player.x, player.y - 34, '✨ 내공 충만! 전투 재개', '#69db7c', 15);
      } else {
        return;
      }
    } else if (state.autoHuntMode === 'SKILL' && player.stamina < player.maxStamina * 0.25 && !isSkillBusy()) {
      const dangerNear = enemies.some(e => e.hp > 0 && e.aiState === 'WINDUP' && Math.hypot(e.x - player.x, e.y - player.y) <= e.attackRange + 36);
      if (!dangerNear) {
        toggleMeditate(true, true);
        spawnFloatingText(player.x, player.y - 34, '🧘 내공 부족 · 운기조식', '#74c0fc', 15);
        return;
      }
    }

    // 3. 위험 시 자동 경공 회피 (WINDUP 중인 근접 적 + 날아오는 투사체 회피)
    if (userSettings.autoDodge && player.dashTimer <= 0 && player.dashCooldown <= 0 && player.slamCastTimer <= 0 && player.stamina >= CONFIG.PLAYER.DASH_COST) {
      const pressInBasic = state.autoHuntMode === 'BASIC' && player.hp > player.maxHp * 0.72 && !!findNearestEnemy(210);
      if (!pressInBasic) {
        for (const p of enemyProjectiles) {
          const d = Math.hypot(p.x - player.x, p.y - player.y);
          if (d <= 120) {
            const toPlayerX = player.x - p.x, toPlayerY = player.y - p.y;
            const dot = p.vx * toPlayerX + p.vy * toPlayerY;
            if (dot > 0) {
              player.angle = Math.atan2(p.vy, p.vx) + Math.PI * 0.68;
              tryDash();
              return;
            }
          }
        }
      }
      for (const e of enemies) {
        if (e.hp > 0 && e.aiState === 'WINDUP' && e.aiTimer < 0.18 && Math.hypot(e.x - player.x, e.y - player.y) <= e.attackRange + player.radius + 16) {
          player.angle = Math.atan2(player.y - e.y, player.x - e.x);
          tryDash();
          return;
        }
      }
    }

    // 4. 가장 가까운 적 / 전리품 탐색
    const nearEnemy = findNearestEnemy(2000);
    let nearDrop = null, nearDropDist = 360;
    for (const d of lootDrops) {
      const dd = Math.hypot(d.x - player.x, d.y - player.y);
      if (dd < nearDropDist) { nearDropDist = dd; nearDrop = d; }
    }

    // 5. 수동 이동 입력이 없을 때 자동 이동
    const hasManualMove = joystick.active || keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD'] || keys['ArrowUp'] || keys['ArrowDown'] || keys['ArrowLeft'] || keys['ArrowRight'];
    if (!hasManualMove && player.slamCastTimer <= 0 && player.dashTimer <= 0) {
      const moveSpeed = (CONFIG.PLAYER.SPEED + gear.moveSpeedBonus) * (player.whirlTimer > 0 ? CONFIG.PLAYER.SKILLS.WHIRLWIND.MOVE_MULT : 1.0);
      let tx = 0, ty = 0, stopDist = 85;
      if (nearDrop && (!nearEnemy || nearDropDist < 220)) {
        tx = nearDrop.x; ty = nearDrop.y; stopDist = 20;
      } else if (nearEnemy) {
        tx = nearEnemy.x; ty = nearEnemy.y; stopDist = 92;
      }
      const dx = tx - player.x, dy = ty - player.y, dist = Math.hypot(dx, dy);
      if (dist > stopDist) {
        let ang = Math.atan2(dy, dx);
        player._ahUnstuckTimer = Math.max(0, (player._ahUnstuckTimer || 0) - dt);
        player._ahCheckTimer = (player._ahCheckTimer || 0) + dt;
        if (player._ahCheckTimer >= 0.45) {
          const moved = Math.hypot(player.x - (player._ahLastX ?? player.x), player.y - (player._ahLastY ?? player.y));
          if (moved < 18 && player.attackCooldown <= 0 && !isSkillBusy()) {
            player._ahUnstuckDir = (player._ahUnstuckDir || 1) * -1;
            player._ahUnstuckTimer = 0.75;
          }
          player._ahLastX = player.x;
          player._ahLastY = player.y;
          player._ahCheckTimer = 0;
        }
        if (player._ahUnstuckTimer > 0) {
          ang += (player._ahUnstuckDir || 1) * 1.48; // ~85도 우회
        }
        player.vx += (Math.cos(ang) * moveSpeed - player.vx) * 10 * dt;
        player.vy += (Math.sin(ang) * moveSpeed - player.vy) * 10 * dt;
        if (player.whirlTimer <= 0) player.angle = ang;
      } else {
        player._ahCheckTimer = 0;
        player._ahUnstuckTimer = 0;
      }
    }

    if (!nearEnemy) return;
    const distToEnemy = Math.hypot(nearEnemy.x - player.x, nearEnemy.y - player.y);

    // 6. 자동 스킬 & 기본 공격 우선순위 로테이션 (이전 스킬 데미지가 전부 끝난 뒤 다음 스킬 실행)
    if (!isSkillBusy()) {
      if (state.autoHuntMode === 'SKILL') {
        if (player.realmIdx >= 5 && player.domainCooldown <= 0 && player.stamina >= CONFIG.PLAYER.SKILLS.SWORD_DOMAIN.COST && (distToEnemy <= 215 || player.hp < player.maxHp * 0.72)) {
          trySwordDomain();
        } else if (player.slamCooldown <= 0 && player.stamina >= CONFIG.PLAYER.SKILLS.RIFT_SLAM.COST && distToEnemy <= 220) {
          tryRiftSlam(true);
        } else if (player.whirlCooldown <= 0 && player.stamina >= CONFIG.PLAYER.SKILLS.WHIRLWIND.COST && distToEnemy <= 165) {
          tryWhirlwind();
        } else if (player.realmIdx >= 5 && player.waveCooldown <= 0 && player.stamina >= CONFIG.PLAYER.SKILLS.SWORD_WAVE.COST && distToEnemy <= 350) {
          trySwordWave(true);
        } else if (distToEnemy <= 145) {
          player.angle = Math.atan2(nearEnemy.y - player.y, nearEnemy.x - player.x);
          tryAttack(true);
        }
      } else if (distToEnemy <= 145) {
        player.angle = Math.atan2(nearEnemy.y - player.y, nearEnemy.x - player.x);
        tryAttack(true);
      }
    }
  }

  function update(dt) {
    if (!state.started || !state.running || state.invOpen || state.martialOpen || state.settingsOpen || state.zoneOpen || state.jeoljeongOpen || state.npcDialogOpen) return;
    if (state.hitstop > 0) { state.hitstop -= dt; return; }
    state.time += dt;
    autoSaveTimer += dt;
    if (autoSaveTimer >= 8.0) { autoSaveTimer = 0; saveGame(false); }
    if (state.shakeTime > 0) state.shakeTime -= dt;
    if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 0; }
    if (player.attackCooldown > 0) player.attackCooldown -= dt; if (player.comboWindow > 0) { player.comboWindow -= dt; if (player.comboWindow <= 0) player.comboStep = 0; }
    if (player.swingAnim > 0) player.swingAnim -= dt; if (player.dashCooldown > 0) player.dashCooldown -= dt; if (player.whirlCooldown > 0) player.whirlCooldown -= dt;
    if (player.slamCooldown > 0) player.slamCooldown -= dt; if (player.waveCooldown > 0) player.waveCooldown -= dt; if (player.domainCooldown > 0) player.domainCooldown -= dt;
    if (player.potionCooldown > 0) player.potionCooldown -= dt; if (player.invulnTimer > 0) player.invulnTimer -= dt; if (player.hitFlash > 0) player.hitFlash -= dt;
    if (player.skillCastLock > 0) player.skillCastLock -= dt;
    const gear = getGearStats();
    const hasManualInput = joystick.active || keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD'] || keys['ArrowUp'] || keys['ArrowDown'] || keys['ArrowLeft'] || keys['ArrowRight'] || keys['KeyJ'] || mouse.down || touchAttack.active;
    if (player.meditating && (hasManualInput || player.hitFlash > 0.14)) {
      player.meditating = false;
      if (player.hitFlash > 0.14) spawnFloatingText(player.x, player.y - 34, '⚠️ 피격으로 운기조식 중단!', '#ff8787', 15);
    }
    if (player.meditating) {
      const mRegen = CONFIG.PLAYER.MEDITATE_STAMINA_REGEN * gear.staminaRegenMult;
      player.stamina = Math.min(player.maxStamina, player.stamina + mRegen * dt);
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * CONFIG.PLAYER.MEDITATE_HP_REGEN_PCT * dt);
      player.vx = 0; player.vy = 0;
      if (Math.random() < dt * 8) {
        spawnParticles(player.x + (Math.random() - 0.5) * 28, player.y + (Math.random() - 0.5) * 14, Math.random() < 0.5 ? '#74c0fc' : '#ffe066', 1, 45);
      }
      if (!state.autoHunt && player.stamina >= player.maxStamina && player.hp >= player.maxHp) {
        player.meditating = false;
        spawnFloatingText(player.x, player.y - 36, '✨ 운기조식 완료!', '#69db7c', 16);
      }
    } else {
      player.stamina = Math.min(player.maxStamina, player.stamina + CONFIG.PLAYER.STAMINA_REGEN * gear.staminaRegenMult * dt);
    }
    updateAutoHunt(dt, gear);

    if (player.queuedSkill) {
      if (state.time > player.queuedSkill.expiresAt) {
        player.queuedSkill = null;
      } else if (!isSkillBusy()) {
        const nextSkill = player.queuedSkill;
        player.queuedSkill = null;
        runQueuedSkill(nextSkill);
      }
    }

    if ((keys['KeyJ'] || mouse.down || touchAttack.active) && !isSkillBusy()) {
      tryAttack(mouse.down ? false : true);
    }

    if (player.slamCastTimer > 0) {
      const spec = CONFIG.PLAYER.SKILLS.RIFT_SLAM; player.slamCastTimer -= dt; const progress = 1 - Math.max(0, player.slamCastTimer / spec.CAST_DELAY);
      player.x += (player.slamTargetX - player.x) * Math.min(1, dt * 14); player.y += (player.slamTargetY - player.y) * Math.min(1, dt * 14); player.z = Math.sin(progress * Math.PI) * 58;
      if (Math.random() < 0.7) afterimages.push({ x: player.x, y: player.y - player.z, alpha: 0.65, color: state.faction.themeColor });
      if (player.slamCastTimer <= 0) executeRiftSlamImpact();
    } else if (player.dashTimer > 0) {
      player.dashTimer -= dt; player.vx = Math.cos(player.dashAngle) * CONFIG.PLAYER.DASH_SPEED; player.vy = Math.sin(player.dashAngle) * CONFIG.PLAYER.DASH_SPEED;
      if (Math.random() < 0.65) afterimages.push({ x: player.x, y: player.y, alpha: 0.55, color: state.faction.themeColor });
    } else {
      let mx = 0, my = 0;
      if (keys['KeyW'] || keys['ArrowUp']) my -= 1; if (keys['KeyS'] || keys['ArrowDown']) my += 1; if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1; if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
      if (joystick.active) { mx = joystick.dx; my = joystick.dy; }
      const isSwinging = player.swingAnim > 0.08 && player.whirlTimer <= 0;
      const speedMult = (player.whirlTimer > 0 ? CONFIG.PLAYER.SKILLS.WHIRLWIND.MOVE_MULT : 1.0) * (isSwinging ? 0.56 : 1.0);
      const moveSpeed = CONFIG.PLAYER.SPEED + gear.moveSpeedBonus;
      const mag = Math.hypot(mx, my);
      if (mag > 0.05) {
        const moveAng = Math.atan2((my / Math.max(1, mag)) / CONFIG.ISO_SCALE_Y, mx / Math.max(1, mag));
        player.vx += (Math.cos(moveAng) * moveSpeed * speedMult * Math.min(1, mag) - player.vx) * 10.5 * dt;
        player.vy += (Math.sin(moveAng) * moveSpeed * speedMult * Math.min(1, mag) - player.vy) * 10.5 * dt;
        if (player.whirlTimer <= 0 && !isSwinging) player.angle = moveAng;
      } else if (!state.autoHunt) {
        const pDamp = Math.pow(0.66, dt * 60);
        player.vx *= pDamp; player.vy *= pDamp;
      }
    }

    const curMoveSpd = Math.hypot(player.vx, player.vy);
    const pWasMoving = !!player._isMovingSmooth;
    const pNowMoving = player.dashTimer <= 0 && player.slamCastTimer <= 0 && (pWasMoving ? curMoveSpd > 24 : curMoveSpd > 42);
    player._isMovingSmooth = pNowMoving;
    const pMbTarget = pNowMoving ? 1 : 0;
    const pMbPrev = typeof player.moveBlend === 'number' ? player.moveBlend : 0;
    player.moveBlend = pMbPrev + (pMbTarget - pMbPrev) * Math.min(1, dt * 12);
    if (typeof player.renderAngle !== 'number') player.renderAngle = player.angle;
    player.renderAngle = lerpAngle(player.renderAngle, player.angle, Math.min(1, dt * 14));
    if (curMoveSpd > 24 && player.slamCastTimer <= 0 && player.dashTimer <= 0) {
      const prevStep = Math.floor((player.walkAnimTime || 0) * 3.2);
      player.walkAnimTime += dt * (curMoveSpd / 192);
      const nextStep = Math.floor(player.walkAnimTime * 3.2);
      if (nextStep !== prevStep) {
        // 발걸음마다 착지 먼지 퍼프를 생성해 미끄러지는 느낌을 제거
        spawnParticles(player.x, player.y + 4, '#c4b190', 3, 46);
      }
      if (!player.tutorialDone && player.tutorialStep === 0 && player.tutProgress.movedDist < 1) {
        advanceTutorial('MOVE');
      }
    }

    if (player.whirlTimer > 0) {
      const spec = CONFIG.PLAYER.SKILLS.WHIRLWIND; player.whirlTimer -= dt; player.whirlSpinAngle += dt * 26; player.whirlTickTimer -= dt;
      if (player.whirlTickTimer <= 0) { player.whirlTickTimer = spec.TICK_INTERVAL; executeWhirlwindTick(); }
    }
    if (player.domainTimer > 0) {
      const spec = CONFIG.PLAYER.SKILLS.SWORD_DOMAIN; player.domainTimer -= dt; player.domainTickTimer -= dt;
      if (player.domainTickTimer <= 0) { player.domainTickTimer = spec.TICK_INTERVAL; executeDomainTick(); }
    }
    if (player.slamCastTimer <= 0) { player.x += player.vx * dt; player.y += player.vy * dt; }

    resolvePropAndArenaCollision(player);

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      if (Math.random() < 0.5) particles.push({ x: pr.x, y: pr.y, vx: (Math.random()-0.5)*40, vy: (Math.random()-0.5)*40, size: 3, color: pr.color, life: 0.18, maxLife: 0.18 });
      for (const e of enemies) {
        if (e.hp <= 0 || pr.hitIds.has(e)) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= pr.radius + e.radius) {
          pr.hitIds.add(e);
          const isCrit = Math.random() < gear.critChance;
          damageEnemy(e, Math.round((CONFIG.PLAYER.SKILLS.SWORD_WAVE.DMG * (pr.isHigh ? 1.3 : 1.0) + gear.bonusAtk * 1.1) * (pr.powerMult || 1.0) * (isCrit ? 1.5 : 1)), pr.angle, isCrit, 120, 0.2);
          if (state.faction.key === 'SAPA') { e.poisonTimer = 2.8; e.poisonTick = 0.5; e.poisonDmg = Math.round(7 + gear.bonusAtk * 0.25); }
        }
      }
      if (pr.life <= 0 || Math.hypot(pr.x, pr.y) > CONFIG.ARENA_RADIUS) projectiles.splice(i, 1);
    }

    updateEnemies(dt); updateLootDrops(dt);
    for (let i = groundBursts.length - 1; i >= 0; i--) { groundBursts[i].life -= dt; if (groundBursts[i].life <= 0) groundBursts.splice(i, 1); }
    for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].life -= dt; if (slashes[i].life <= 0) slashes.splice(i, 1); }
    for (let i = shockwaves.length - 1; i >= 0; i--) { shockwaves[i].life -= dt; if (shockwaves[i].life <= 0) shockwaves.splice(i, 1); }
    for (let i = riftCracks.length - 1; i >= 0; i--) { riftCracks[i].life -= dt; if (riftCracks[i].life <= 0) riftCracks.splice(i, 1); }
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt; if (p.life <= 0) particles.splice(i, 1); }
    for (let i = floatingTexts.length - 1; i >= 0; i--) { const ft = floatingTexts[i]; ft.y += ft.vy * dt; ft.vy *= 0.94; ft.life -= dt; if (ft.life <= 0) floatingTexts.splice(i, 1); }
    for (let i = afterimages.length - 1; i >= 0; i--) { afterimages[i].alpha -= dt * 2.5; if (afterimages[i].alpha <= 0) afterimages.splice(i, 1); }

    state.camera.x += (player.x - state.camera.x) * 6.2 * dt;
    state.camera.y += (player.y * CONFIG.ISO_SCALE_Y - state.camera.y) * 6.2 * dt;
    updateHUD();
  }

  function toScreen(wx, wy) { return { x: width / 2 + (wx - state.camera.x), y: height / 2 + (wy * CONFIG.ISO_SCALE_Y - state.camera.y) }; }

  function render() {
    const curZone = getCurrentZone();
    ctx.fillStyle = curZone.bgColor || '#182114'; ctx.fillRect(0, 0, width, height);
    ctx.save();
    if (state.shakeTime > 0) { const mag = state.shakeIntensity * (state.shakeTime / 0.2); ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2); }

    const factionCourtKey = state.faction.key === 'JEONGPA' ? 'JEONGPA_STONE' : (state.faction.key === 'CHEONMA' ? 'CHEONMA_BASALT' : 'SAPA_GRAVEL');
    const baseTileKey = curZone.courtTile || factionCourtKey;
    const grassTile = getBakedIsoTile(curZone.groundTile || 'FOREST_GRASS');
    const dirtTile = getBakedIsoTile(curZone.patchTile || 'FOREST_DIRT');
    const courtTile = getBakedIsoTile(baseTileKey);

    // 1. 전체 숲 바닥: ISO_SCALE_Y 사전 스케일 패턴으로 매 프레임 비균일 리샘플링 제거
    if (grassTile && grassTile.width > 0) {
      if (!tileCache._patGrassScaled || tileCache._patGrassSrc !== grassTile) {
        const sc = document.createElement('canvas');
        sc.width = grassTile.width;
        sc.height = Math.max(1, Math.round(grassTile.height * CONFIG.ISO_SCALE_Y));
        const sctx = sc.getContext('2d');
        sctx.drawImage(grassTile, 0, 0, sc.width, sc.height);
        tileCache._patGrassScaled = ctx.createPattern(sc, 'repeat');
        tileCache._patGrassSrc = grassTile;
      }
      ctx.save();
      ctx.translate(width / 2 - state.camera.x, height / 2 - state.camera.y);
      ctx.fillStyle = tileCache._patGrassScaled;
      ctx.fillRect(state.camera.x - width / 2 - 32, state.camera.y - height / 2 - 32, width + 64, height + 64);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(width / 2 - state.camera.x, height / 2 - state.camera.y);
    ctx.scale(1, CONFIG.ISO_SCALE_Y);

    const viewHalfW = width * 0.6 + 64;
    const viewHalfH = (height * 0.6) / CONFIG.ISO_SCALE_Y + 64;
    const vx0 = state.camera.x - viewHalfW, vy0 = (state.camera.y / CONFIG.ISO_SCALE_Y) - viewHalfH;

    // 2. 자연스러운 흙길/공터 패치 (사전 베이킹 + 뷰포트 컬링)
    if (dirtTile && dirtTile.width > 0) {
      if (!tileCache._dirtPatchCanvas || tileCache._patDirtSrc !== dirtTile) {
        const dc = document.createElement('canvas'); dc.width = 256; dc.height = 256;
        const dctx = dc.getContext('2d');
        dctx.fillStyle = dctx.createPattern(dirtTile, 'repeat');
        dctx.fillRect(0, 0, 256, 256);
        dctx.globalCompositeOperation = 'destination-in';
        const fg = dctx.createRadialGradient(128, 128, 52, 128, 128, 126);
        fg.addColorStop(0, 'rgba(0,0,0,1)');
        fg.addColorStop(0.62, 'rgba(0,0,0,0.78)');
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = fg;
        dctx.fillRect(0, 0, 256, 256);
        dctx.globalCompositeOperation = 'source-over';
        tileCache._dirtPatchCanvas = dc;
        tileCache._patDirtSrc = dirtTile;
      }
      const dirtSpots = [
        [0, 320, 145], [340, 110, 130], [-360, -140, 135], [220, -340, 120],
        [-240, 420, 140], [560, -280, 150], [-580, 260, 145], [480, 460, 160],
        [980, -380, 165], [-960, -480, 160], [-880, 740, 175], [240, 1080, 165],
        [-320, -1040, 155], [1120, 780, 195]
      ];
      ctx.globalAlpha = 0.72;
      for (const [dx, dy, dr] of dirtSpots) {
        if (dx + dr < vx0 || dx - dr > vx0 + viewHalfW * 2 || dy + dr < vy0 || dy - dr > vy0 + viewHalfH * 2) continue;
        ctx.drawImage(tileCache._dirtPatchCanvas, dx - dr, dy - dr, dr * 2, dr * 2);
      }
      ctx.globalAlpha = 1;
    }

    // 3. 거점 연무장 석판: 사전 베이킹 캐시로 매 프레임 clip/gradient 제거
    if (courtTile && courtTile.width > 0) {
      if (!tileCache._courtCanvas || tileCache._patCourtSrc !== courtTile || tileCache._patCourtKey !== baseTileKey) {
        const cc = document.createElement('canvas'); cc.width = 560; cc.height = 560;
        const cctx = cc.getContext('2d');
        cctx.beginPath(); cctx.arc(280, 280, 275, 0, Math.PI * 2); cctx.clip();
        cctx.fillStyle = cctx.createPattern(courtTile, 'repeat');
        cctx.fillRect(0, 0, 560, 560);
        const edgeGrad = cctx.createRadialGradient(280, 280, 205, 280, 280, 275);
        edgeGrad.addColorStop(0, 'rgba(18, 22, 14, 0)');
        edgeGrad.addColorStop(1, 'rgba(18, 22, 14, 0.75)');
        cctx.fillStyle = edgeGrad;
        cctx.fillRect(0, 0, 560, 560);
        tileCache._courtCanvas = cc;
        tileCache._patCourtSrc = courtTile;
        tileCache._patCourtKey = baseTileKey;
      }
      ctx.drawImage(tileCache._courtCanvas, -280, -280);
    }

    // 4. 아레나 외곽 안개 경계 (그라데이션 캐싱)
    if (!tileCache._borderGrad) {
      const bg = ctx.createRadialGradient(0, 0, CONFIG.ARENA_RADIUS - 70, 0, 0, CONFIG.ARENA_RADIUS + 40);
      bg.addColorStop(0, 'rgba(12, 16, 10, 0)');
      bg.addColorStop(0.7, 'rgba(12, 16, 10, 0.55)');
      bg.addColorStop(1, 'rgba(8, 10, 7, 0.92)');
      tileCache._borderGrad = bg;
    }
    ctx.strokeStyle = tileCache._borderGrad; ctx.lineWidth = 110;
    ctx.beginPath(); ctx.arc(0, 0, CONFIG.ARENA_RADIUS, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    if (player.domainTimer > 0) {
      const dp = toScreen(player.x, player.y);
      const curM = getCurrentMartial(), isJin = isJinMartial(curM), isAwk = player.awakened && isHighestMartial(curM), vfx = getRealmVfxLevel();
      const fxCol = getRealmFxColor(vfx, curM, isAwk || isJin);
      const jinRangeMult = isJin ? 1.16 : 1.0;
      const effR = CONFIG.PLAYER.SKILLS.SWORD_DOMAIN.RADIUS * (0.74 + Math.min(vfx.tier, 6) * 0.08) * jinRangeMult;
      const mKey = curM.iconId || curM.id;
      const domImg = spriteAssets.vfx[`domain_${mKey}`] || spriteAssets.vfx[`domain_${state.faction.key.toLowerCase()}`] || null;
      ctx.save(); ctx.translate(dp.x, dp.y); ctx.scale(1, CONFIG.ISO_SCALE_Y);
      if (domImg) {
        ctx.globalAlpha = (0.48 + (vfx.tier - 3) * 0.1) + Math.sin(state.time * 6) * 0.08;
        ctx.rotate(state.time * 0.9);
        ctx.drawImage(domImg, -effR, -effR, effR * 2, effR * 2);
      }
      ctx.strokeStyle = fxCol;
      ctx.globalAlpha = (vfx.tier <= 2 ? 0.34 : (vfx.tier === 3 ? 0.48 : 0.62)) + Math.sin(state.time * 7) * 0.1;
      ctx.lineWidth = vfx.tier >= 5 ? 3.8 : (vfx.tier === 4 ? 2.8 : (vfx.tier === 3 ? 2.0 : 1.5));
      ctx.beginPath(); ctx.arc(0, 0, effR * 0.94, 0, Math.PI * 2); ctx.stroke();
      if (vfx.tier === 3) {
        ctx.globalAlpha = 0.28; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, effR * 0.76, state.time * 1.5, state.time * 1.5 + Math.PI * 1.3); ctx.stroke();
      } else if (vfx.tier >= 4 && curM.fxStyle === 'maehwa') {
        ctx.fillStyle = '#ff85b3';
        for (let p = 0; p < 4 + Math.min(vfx.tier, 5); p++) {
          const pa = state.time * 1.6 + (p * Math.PI * 2) / (4 + Math.min(vfx.tier, 5));
          ctx.beginPath(); ctx.arc(Math.cos(pa) * effR * 0.78, Math.sin(pa) * effR * 0.78, 4 + Math.min(vfx.tier, 5) * 0.5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (vfx.tier >= 4 && curM.fxStyle === 'taegeuk') {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, effR * 0.62, state.time * 2, state.time * 2 + Math.PI); ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(0, 0, effR * 0.62, state.time * 2 + Math.PI, state.time * 2 + Math.PI * 2); ctx.stroke();
      } else if (vfx.tier >= 4 && curM.fxStyle === 'mukhyang') {
        ctx.fillStyle = fxCol;
        for (let p = 0; p < 6; p++) {
          const pa = -state.time * 2.1 + (p * Math.PI * 2) / 6;
          ctx.beginPath(); ctx.arc(Math.cos(pa) * effR * 0.74, Math.sin(pa) * effR * 0.74, 4.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#e599f7'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, effR * 0.54, state.time * 1.8, state.time * 1.8 + Math.PI * 1.4); ctx.stroke();
      } else if (vfx.tier >= 4 && curM.fxStyle === 'poison_blade') {
        ctx.strokeStyle = fxCol; ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let k = 0; k <= 16; k++) {
          const a = -state.time * 1.5 + (k * Math.PI * 2) / 16;
          const rad = effR * (k % 2 === 0 ? 0.88 : 0.72);
          const rx = Math.cos(a) * rad, ry = Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
      } else if (vfx.tier >= 4 && curM.fxStyle === 'blood_dragon') {
        ctx.strokeStyle = '#1a0508'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, effR * 0.72, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = fxCol; ctx.lineWidth = 2.4;
        for (let k = 0; k < 6; k++) {
          const a = state.time * 1.1 + (k * Math.PI) / 3;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * effR * 0.35, Math.sin(a) * effR * 0.35); ctx.lineTo(Math.cos(a) * effR * 0.9, Math.sin(a) * effR * 0.9); ctx.stroke();
        }
      } else if (vfx.tier >= 4 && curM.fxStyle === 'thunder_blade') {
        ctx.strokeStyle = fxCol; ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const a = state.time * 2.4 + (k * Math.PI * 2) / 12;
          const jitter = (k % 2 === 0 ? 0.92 : 0.68);
          const rx = Math.cos(a) * effR * jitter, ry = Math.sin(a) * effR * jitter;
          if (k === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
      } else if (vfx.tier >= 4 && (curM.fxStyle === 'blade_basic' || curM.fxStyle === 'dragon')) {
        ctx.strokeStyle = fxCol; ctx.lineWidth = 1.8 + Math.min(vfx.tier, 5) * 0.35;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = state.time * 0.8 + (k * Math.PI) / 4;
          const rx = Math.cos(a) * effR * 0.85, ry = Math.sin(a) * effR * 0.85;
          if (k === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
    }

    for (const d of groundDecals) { const p = toScreen(d.x, d.y); ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, CONFIG.ISO_SCALE_Y); ctx.fillStyle = `rgba(82, 18, 18, ${d.alpha})`; ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    for (const rc of riftCracks) {
      const p = toScreen(rc.x, rc.y); const alpha = Math.min(1, rc.life / rc.maxLife);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, CONFIG.ISO_SCALE_Y); ctx.strokeStyle = rc.color || state.faction.themeColor; ctx.globalAlpha = alpha * 0.9; ctx.lineWidth = 3.5;
      for (const ln of rc.lines) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ln.angle + 0.15) * ln.len * 0.5, Math.sin(ln.angle + 0.15) * ln.len * 0.5); ctx.lineTo(Math.cos(ln.angle) * ln.len, Math.sin(ln.angle) * ln.len); ctx.stroke(); }
      ctx.restore();
    }

    for (const drop of lootDrops) {
      const dp = toScreen(drop.x, drop.y);
      if (dp.x < -120 || dp.x > width + 120 || dp.y < -150 || dp.y > height + 120) continue;
      const rKey = drop.item.rarity.key, rColor = drop.item.rarity.color, bob = Math.sin(drop.bobPhase) * 3.5;
      const isLeg = rKey === 'LEGEND', isEpic = rKey === 'EPIC', isRare = rKey === 'RARE';
      drawUniversalCastShadow(ctx, dp.x, dp.y, isLeg ? 15 : 10, isLeg ? 9 : 6, 0.5, 0.45);

      // 바닥 등급 오라 링
      ctx.save(); ctx.translate(dp.x, dp.y); ctx.scale(1, CONFIG.ISO_SCALE_Y);
      ctx.fillStyle = drop.item.rarity.glow;
      const baseR = isLeg ? 24 : (isEpic ? 19 : (isRare ? 15 : 11));
      ctx.beginPath(); ctx.arc(0, 0, baseR, 0, Math.PI * 2); ctx.fill();
      if (isRare || isEpic || isLeg) {
        const pulse = 1 + Math.sin(state.time * (isLeg ? 6 : 4) + drop.bobPhase) * 0.14;
        ctx.strokeStyle = rColor; ctx.lineWidth = isLeg ? 2.4 : 1.6;
        ctx.beginPath(); ctx.arc(0, 0, baseR * 1.15 * pulse, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();

      // 등급별 수직 빛기둥 (오프스크린 캐시 재사용)
      if (rKey !== 'COMMON') {
        if (!tileCache._lootBeams) tileCache._lootBeams = {};
        let beamImg = tileCache._lootBeams[rKey];
        const beamH = isLeg ? 155 : (isEpic ? 100 : 54);
        const beamW = isLeg ? 22 : (isEpic ? 14 : 6);
        if (!beamImg) {
          beamImg = document.createElement('canvas');
          beamImg.width = beamW; beamImg.height = beamH;
          const bctx = beamImg.getContext('2d');
          const grad = bctx.createLinearGradient(0, beamH, 0, 0);
          grad.addColorStop(0, rColor);
          grad.addColorStop(0.4, drop.item.rarity.glow);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          bctx.fillStyle = grad;
          bctx.fillRect(0, 0, beamW, beamH);
          if (isLeg) {
            const coreGrad = bctx.createLinearGradient(0, beamH, 0, beamH * 0.15);
            coreGrad.addColorStop(0, '#ffffff'); coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
            bctx.fillStyle = coreGrad;
            bctx.fillRect(beamW / 2 - 1.5, beamH * 0.15, 3, beamH * 0.85);
          }
          tileCache._lootBeams[rKey] = beamImg;
        }
        ctx.drawImage(beamImg, dp.x - beamW / 2, dp.y - beamH);
      }

      // 절세/상급 회전 성광
      if (isLeg || isEpic) {
        ctx.save(); ctx.translate(dp.x, dp.y - 16 + bob); ctx.rotate(state.time * (isLeg ? 2.4 : 1.5));
        ctx.strokeStyle = isLeg ? '#fff3bf' : rColor; ctx.lineWidth = isLeg ? 2.2 : 1.4;
        const sr = isLeg ? 24 : 18;
        ctx.beginPath();
        ctx.moveTo(-sr, 0); ctx.lineTo(sr, 0);
        ctx.moveTo(0, -sr); ctx.lineTo(0, sr);
        ctx.stroke(); ctx.restore();
      }

      const iconSz = isLeg ? 38 : (isEpic ? 34 : (isRare ? 31 : 27));
      const dropImg = spriteAssets.items[drop.item.type] && spriteAssets.items[drop.item.type][rKey];
      if (dropImg) {
        ctx.drawImage(dropImg, dp.x - iconSz / 2, dp.y - iconSz + 2 + bob, iconSz, iconSz);
      } else {
        ctx.font = `${isLeg ? 21 : 17}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(drop.item.icon, dp.x, dp.y - 8 + bob);
      }

      // 직관적 등급 배너 이름표 (measureText 최초 1회 캐싱)
      const label = isLeg ? `★ ${drop.item.name}` : drop.item.name;
      ctx.font = `${isLeg || isEpic ? '800' : '700'} ${isLeg ? 12 : 11}px sans-serif`;
      ctx.textAlign = 'center';
      if (drop._labelWidth === undefined) drop._labelWidth = ctx.measureText(label).width + 12;
      const tw = drop._labelWidth;
      const ly = dp.y - iconSz - 6 + bob;
      ctx.fillStyle = isLeg ? 'rgba(32, 22, 6, 0.88)' : 'rgba(12, 13, 11, 0.76)';
      ctx.fillRect(dp.x - tw / 2, ly - 11, tw, 15);
      if (rKey !== 'COMMON') {
        ctx.strokeStyle = rColor; ctx.lineWidth = isLeg ? 1.5 : 1;
        ctx.strokeRect(dp.x - tw / 2, ly - 11, tw, 15);
      }
      ctx.fillStyle = rColor;
      ctx.fillText(label, dp.x, ly);
    }

    if (player.slamCastTimer > 0) { const tp = toScreen(player.slamTargetX, player.slamTargetY); ctx.save(); ctx.translate(tp.x, tp.y); ctx.scale(1, CONFIG.ISO_SCALE_Y); ctx.strokeStyle = state.faction.themeColor; ctx.fillStyle = state.faction.auraColor; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, CONFIG.PLAYER.SKILLS.RIFT_SLAM.RADIUS, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
    for (const e of enemies) {
      if (e.aiState === 'WINDUP') {
        const ep = toScreen(e.x, e.y), progress = 1 - (e.aiTimer / WILD_CREATURES[e.type].windup);
        ctx.save(); ctx.translate(ep.x, ep.y); ctx.scale(1, CONFIG.ISO_SCALE_Y); ctx.fillStyle = `rgba(224, 49, 49, ${0.18 + progress * 0.3})`; ctx.strokeStyle = 'rgba(255, 107, 107, 0.85)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, e.attackRange, e.attackAngle - 0.9, e.attackAngle + 0.9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      }
    }
    for (const sw of shockwaves) { const sp = toScreen(sw.x, sw.y), progress = 1 - (sw.life / sw.maxLife); ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(1, CONFIG.ISO_SCALE_Y); ctx.strokeStyle = sw.color; ctx.globalAlpha = 1 - progress; ctx.lineWidth = 9 * (1 - progress); ctx.beginPath(); ctx.arc(0, 0, sw.maxR * (0.2 + progress * 0.85), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }

    if (!tileCache._renderList) tileCache._renderList = [];
    const renderList = tileCache._renderList;
    renderList.length = 0;
    renderList.push({ kind: 'player', y: player.y, obj: player });
    const cullMinX = vx0 - 220, cullMaxX = vx0 + viewHalfW * 2 + 220;
    const cullMinY = vy0 - 220, cullMaxY = vy0 + viewHalfH * 2 + 220;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.x >= cullMinX && e.x <= cullMaxX && e.y >= cullMinY && e.y <= cullMaxY) {
        renderList.push({ kind: 'enemy', y: e.y, obj: e });
      }
    }
    for (let i = 0; i < worldProps.length; i++) {
      const p = worldProps[i];
      if (p.x >= cullMinX && p.x <= cullMaxX && p.y >= cullMinY && p.y <= cullMaxY) {
        renderList.push({ kind: 'prop', y: p.y, obj: p });
      }
    }
    const npc = getGuideNpc();
    if (npc.x >= cullMinX && npc.x <= cullMaxX && npc.y >= cullMinY && npc.y <= cullMaxY) {
      renderList.push({ kind: 'npc', y: npc.y, obj: npc });
    }
    const zonePortals = getZonePortals();
    for (const pt of zonePortals) {
      if (pt.x >= cullMinX && pt.x <= cullMaxX && pt.y >= cullMinY && pt.y <= cullMaxY) {
        renderList.push({ kind: 'portal', y: pt.y, obj: pt });
      }
    }
    renderList.sort((a, b) => a.y - b.y);

    for (const ai of afterimages) { const sp = toScreen(ai.x, ai.y); ctx.fillStyle = ai.color || '#adb5bd'; ctx.globalAlpha = ai.alpha * 0.4; ctx.beginPath(); ctx.arc(sp.x, sp.y - 24, 15, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;

    for (const item of renderList) {
      if (item.kind === 'prop') drawWorldProp(item.obj);
      else if (item.kind === 'npc') drawGuideNpcEntity(item.obj);
      else if (item.kind === 'portal') drawPortalStone(item.obj);
      else if (item.kind === 'player') drawPlayerEntity();
      else drawWildCreatureEntity(item.obj);
    }

    function drawPortalStone(pt) {
      const sp = toScreen(pt.x, pt.y);
      const zTarget = ZONES[pt.targetZone];
      const ready = zTarget && player.realmIdx >= zTarget.recRealm;
      const dist = Math.hypot(player.x - pt.x, player.y - pt.y);
      const near = dist <= 96;
      const bob = Math.sin(state.time * 2.8 + pt.x * 0.02) * 4.5;
      const ringCol = ready ? pt.color : '#ff6b6b';

      // 바닥 회전 오방진 / 포탈 링
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.scale(1, CONFIG.ISO_SCALE_Y);
      ctx.strokeStyle = ringCol;
      ctx.globalAlpha = near ? 0.92 : 0.6;
      ctx.lineWidth = near ? 3 : 2;
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(state.time * 1.1);
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // 부유하는 이동 신석 (비석)
      ctx.save();
      ctx.translate(sp.x, sp.y - 16 + bob);
      ctx.shadowColor = ringCol;
      ctx.shadowBlur = near ? 20 : 12;
      const grad = ctx.createLinearGradient(0, -56, 0, 6);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.28, ringCol);
      grad.addColorStop(1, '#1e1b24');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#fff3d1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(18, -32);
      ctx.lineTo(13, 4);
      ctx.lineTo(-13, 4);
      ctx.lineTo(-18, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 중앙 발광 룬 문자
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#fff9db';
      ctx.font = '900 15px "Noto Serif KR", serif';
      ctx.textAlign = 'center';
      ctx.fillText('傳', 0, -24);
      ctx.restore();

      // 이름표 & 권장 경지 안내
      ctx.save();
      ctx.textAlign = 'center';
      const label = near ? `⛩️ ${pt.label} [G / 클릭]` : `⛩️ ${pt.label}`;
      ctx.font = near ? '900 12.5px "Noto Serif KR", sans-serif' : '800 11.5px "Noto Serif KR", sans-serif';
      ctx.fillStyle = '#000';
      ctx.fillText(label, sp.x + 1, sp.y - 88);
      ctx.fillStyle = ready ? '#fff3bf' : '#ffa8a8';
      ctx.fillText(label, sp.x, sp.y - 89);
      if (zTarget && !ready) {
        ctx.font = '700 10px sans-serif';
        ctx.fillStyle = '#000';
        ctx.fillText(`(${zTarget.recLabel})`, sp.x + 1, sp.y - 74);
        ctx.fillStyle = '#ff8787';
        ctx.fillText(`(${zTarget.recLabel})`, sp.x, sp.y - 75);
      }
      ctx.restore();
    }

    function drawGuideNpcEntity(gNpc) {
      const sp = toScreen(gNpc.x, gNpc.y);
      const f = state.faction;
      const dist = Math.hypot(player.x - gNpc.x, player.y - gNpc.y);
      const near = dist <= 160;
      const breath = Math.sin(state.time * 2.3) * 1.8;

      ctx.save();
      ctx.translate(sp.x, sp.y);
      drawUniversalCastShadow(ctx, 0, 0, 17, 9, 1.0, 0.55);

      // 발밑 문파 진기 오라 링
      ctx.save();
      ctx.scale(1, CONFIG.ISO_SCALE_Y);
      const pulse = 0.72 + Math.sin(state.time * 3.2) * 0.25;
      ctx.strokeStyle = f.themeColor;
      ctx.globalAlpha = near ? 0.85 : 0.45 * pulse;
      ctx.lineWidth = near ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 21 + Math.sin(state.time * 2.5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // NPC 스프라이트 (플레이어와 동일한 2.5D 비율)
      const npcImg = spriteAssets.npcs && spriteAssets.npcs[f.key];
      const npcScale = 0.45;
      if (npcImg) {
        const dw = npcImg.width * npcScale;
        const dh = npcImg.height * npcScale;
        ctx.drawImage(npcImg, -dw / 2, -dh * 0.95 + 3 + breath, dw, dh);
      } else {
        ctx.fillStyle = f.robeColor;
        ctx.beginPath(); ctx.ellipse(0, -26 + breath, 12, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0b899';
        ctx.beginPath(); ctx.arc(0, -54 + breath, 8.5, 0, Math.PI * 2); ctx.fill();
      }

      // 이름표 & 퀘스트 마커
      const tagY = npcImg ? (-npcImg.height * npcScale - 8 + breath) : -72 + breath;
      ctx.font = '800 12px "Noto Serif KR", sans-serif';
      ctx.textAlign = 'center';
      const label = `[스승] ${gNpc.name}`;
      ctx.fillStyle = 'rgba(10, 9, 8, 0.78)';
      const tw = ctx.measureText(label).width + 14;
      ctx.fillRect(-tw / 2, tagY - 13, tw, 17);
      ctx.strokeStyle = f.themeColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(-tw / 2, tagY - 13, tw, 17);
      ctx.fillStyle = f.themeColor;
      ctx.fillText(label, 0, tagY);

      if (!player.tutorialDone) {
        const ready = isTutorialReadyToReport();
        const mark = ready ? '?' : '!';
        const markY = tagY - 24 + Math.sin(state.time * 5) * 3;
        ctx.font = '900 18px "Noto Serif KR", sans-serif';
        ctx.fillStyle = '#000';
        ctx.fillText(mark, 1, markY + 1);
        ctx.fillStyle = ready ? '#ffe066' : '#74c0fc';
        ctx.fillText(mark, 0, markY);
      }

      if (near) {
        ctx.font = '800 11px "Noto Sans KR", sans-serif';
        const prompt = '[G] 대화 / 클릭';
        const pw = ctx.measureText(prompt).width + 12;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(-pw / 2, 12, pw, 17);
        ctx.fillStyle = '#ffe066';
        ctx.fillText(prompt, 0, 24);
      }
      ctx.restore();
    }

    if (player.whirlTimer > 0) {
      const wp = toScreen(player.x, player.y);
      const curM = getCurrentMartial(), isAwk = player.awakened && isHighestMartial(curM), vfx = getRealmVfxLevel();
      const fxCol = getRealmFxColor(vfx, curM, isAwk);
      const mKey = curM.iconId || curM.id;
      const whirlImg = vfx.tier >= 4 ? (spriteAssets.vfx[`whirl_${mKey}`] || spriteAssets.vfx[`whirl_${state.faction.key.toLowerCase()}`]) : null;
      const wr = CONFIG.PLAYER.SKILLS.WHIRLWIND.RADIUS * (0.72 + Math.min(vfx.tier, 6) * 0.08) * (curM.arcMult ? Math.min(1.18, curM.arcMult) : 1.0);
      ctx.save(); ctx.translate(wp.x, wp.y - 18); ctx.scale(1, CONFIG.ISO_SCALE_Y);
      ctx.globalAlpha = vfx.alpha * 0.9;
      ctx.rotate(player.whirlSpinAngle);
      if (whirlImg) {
        ctx.drawImage(whirlImg, -wr, -wr, wr * 2, wr * 2);
      }
      ctx.strokeStyle = fxCol;
      ctx.lineWidth = vfx.tier >= 5 ? 4.8 : (vfx.tier >= 4 ? 3.2 : (vfx.tier === 3 ? 2.4 : (1.5 + vfx.tier * 0.4)));
      ctx.beginPath(); ctx.arc(0, 0, wr * 0.9, 0, Math.PI * 1.4); ctx.stroke();
      if (vfx.tier >= 2) {
        ctx.globalAlpha = vfx.alpha * 0.65;
        ctx.beginPath(); ctx.arc(0, 0, wr * 0.65, Math.PI, Math.PI * 2.35); ctx.stroke();
      }
      if (vfx.tier >= 7) {
        ctx.strokeStyle = '#fff9db'; ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(0, 0, wr * 1.02, 0.3, Math.PI * 1.7); ctx.stroke();
      }
      ctx.restore();
    }

    for (const gb of groundBursts) {
      const gp = toScreen(gb.x, gb.y), ratio = gb.life / gb.maxLife;
      const gTier = gb.vfxTier !== undefined ? gb.vfxTier : 2;
      const bImg = gTier >= 4 ? spriteAssets.vfx[gb.vfxKey] : null;
      const sc = gb.scale * (0.7 + (1 - ratio) * 0.55);
      const gAlpha = gb.vfxAlpha !== undefined ? gb.vfxAlpha : 1.0;
      ctx.save(); ctx.translate(gp.x, gp.y - 12);
      ctx.globalAlpha = Math.min(1, ratio * 1.6) * gAlpha;
      if (bImg) {
        const resNorm = bImg.width > 0 ? (240 / bImg.width) : 1;
        const dw = bImg.width * 1.1 * sc * resNorm;
        const dh = bImg.height * 1.1 * sc * resNorm;
        ctx.drawImage(bImg, -dw * 0.5, -dh * 0.6, dw, dh);
      }
      ctx.strokeStyle = gb.color || '#dee2e6';
      ctx.lineWidth = (gTier >= 5 ? 4.2 : (gTier >= 3 ? 2.8 : 1.8)) * ratio;
      ctx.beginPath(); ctx.ellipse(0, 8, 68 * sc, 68 * sc * CONFIG.ISO_SCALE_Y, 0, 0, Math.PI * 2); ctx.stroke();
      if (gTier >= 5) {
        ctx.strokeStyle = '#fff9db'; ctx.lineWidth = 2.0 * ratio;
        ctx.beginPath(); ctx.ellipse(0, 8, 44 * sc, 44 * sc * CONFIG.ISO_SCALE_Y, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    for (const s of slashes) {
      const sp = toScreen(s.x, s.y), ratio = s.life / s.maxLife;
      const fLower = state.faction.key.toLowerCase();
      const sTier = s.vfxTier !== undefined ? s.vfxTier : 2;
      const sScale = s.vfxScale !== undefined ? s.vfxScale : 1.0;
      const sAlpha = s.vfxAlpha !== undefined ? s.vfxAlpha : 1.0;
      // 삼류~일류(<=2): 검기 스프라이트 미사용 (순수 물리 검풍/강철 궤적)
      // 절정(3): 푸르스름한 검기 응축 (얇은 청광 호)
      // 초절정(4)~생사경(7): 무공 고유 검기·검강 스프라이트 발현
      const sImg = sTier >= 4
        ? ((s.martialId && spriteAssets.vfx['slash_' + s.martialId]) || (s.isHigh ? spriteAssets.vfx[`slash_high_${fLower}`] : spriteAssets.vfx.slash_low))
        : null;
      if (sImg) {
        ctx.save(); ctx.translate(sp.x, sp.y - 22); ctx.scale(1, CONFIG.ISO_SCALE_Y);
        ctx.rotate(s.angle);
        if (s.step === 2) ctx.scale(1, -1);
        ctx.globalAlpha = Math.min(1, ratio * 1.5) * sAlpha;
        const r = s.range * sScale * (1.04 - ratio * 0.1);
        ctx.drawImage(sImg, -r, -r, r * 2, r * 2);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = (sTier >= 5 ? 4.6 : 2.8) * ratio;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.92, -s.arc * 0.45, s.arc * 0.45); ctx.stroke();
        if (sTier >= 7) {
          ctx.strokeStyle = '#fff9db'; ctx.lineWidth = 2.4 * ratio;
          ctx.beginPath(); ctx.arc(0, 0, r * 1.02, -s.arc * 0.38, s.arc * 0.38); ctx.stroke();
        }
        if ((s.isAwk || sTier >= 4) && s.fxStyle === 'maehwa') {
          ctx.fillStyle = '#ff85b3';
          for (let p = 0; p < 5; p++) {
            const pa = (-0.5 + p * 0.25) * s.arc;
            const pr = r * (0.65 + (1 - ratio) * 0.35);
            ctx.beginPath(); ctx.arc(Math.cos(pa) * pr, Math.sin(pa) * pr, 5 * ratio, 0, Math.PI * 2); ctx.fill();
          }
        } else if ((s.isAwk || sTier >= 4) && s.fxStyle === 'taegeuk') {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * ratio;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.72, -s.arc * 0.38, s.arc * 0.38); ctx.stroke();
        } else if ((s.isAwk || sTier >= 4) && s.fxStyle === 'dragon') {
          ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 3.2 * ratio;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.78, -s.arc * 0.42, s.arc * 0.42); ctx.stroke();
        } else if ((s.isAwk || sTier >= 4) && s.fxStyle === 'mukhyang') {
          ctx.strokeStyle = '#f3d9fa'; ctx.lineWidth = 1.6 * ratio;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.80, -s.arc * 0.44, s.arc * 0.44); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, r * 0.68, -s.arc * 0.34, s.arc * 0.34); ctx.stroke();
        } else if ((s.isAwk || sTier >= 4) && s.fxStyle === 'poison_blade') {
          ctx.strokeStyle = '#ffc078'; ctx.lineWidth = 2.6 * ratio;
          ctx.beginPath();
          for (let p = 0; p <= 8; p++) {
            const pa = (-0.45 + p * 0.1125) * s.arc;
            const pr = r * (p % 2 === 0 ? 0.96 : 0.78);
            if (p === 0) ctx.moveTo(Math.cos(pa) * pr, Math.sin(pa) * pr);
            else ctx.lineTo(Math.cos(pa) * pr, Math.sin(pa) * pr);
          }
          ctx.stroke();
        } else if ((s.isAwk || sTier >= 4) && s.fxStyle === 'blood_dragon') {
          ctx.strokeStyle = '#1a0508'; ctx.lineWidth = 5.5 * ratio;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.84, -s.arc * 0.4, s.arc * 0.4); ctx.stroke();
          ctx.strokeStyle = s.color; ctx.lineWidth = 2.4 * ratio;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.84, -s.arc * 0.4, s.arc * 0.4); ctx.stroke();
        } else if ((s.isAwk || sTier >= 4) && s.fxStyle === 'thunder_blade') {
          ctx.strokeStyle = '#e599f7'; ctx.lineWidth = 2.4 * ratio;
          ctx.beginPath();
          for (let p = 0; p <= 6; p++) {
            const pa = (-0.42 + p * 0.14) * s.arc;
            const pr = r * (p % 2 === 0 ? 0.94 : 0.74);
            if (p === 0) ctx.moveTo(Math.cos(pa) * pr, Math.sin(pa) * pr);
            else ctx.lineTo(Math.cos(pa) * pr, Math.sin(pa) * pr);
          }
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // 삼류~절정: 경지에 맞는 절제된 물리 궤적 / 푸르스름한 검기 맺힘
        const r = s.range * (1.04 - ratio * 0.12);
        ctx.save(); ctx.translate(sp.x, sp.y - 20); ctx.scale(1, CONFIG.ISO_SCALE_Y);
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = ratio * sAlpha;
        ctx.lineWidth = (sTier === 3 ? 6.5 : (sTier === 2 ? 5.0 : 3.5)) * ratio;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, r, s.angle - s.arc * 0.48, s.angle + s.arc * 0.48); ctx.stroke();
        if (sTier >= 1) {
          ctx.strokeStyle = sTier === 3 ? '#d0ebff' : '#ffffff';
          ctx.globalAlpha = ratio * sAlpha * 0.65;
          ctx.lineWidth = (sTier === 3 ? 2.5 : 1.4) * ratio;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.86, s.angle - s.arc * 0.36, s.angle + s.arc * 0.36); ctx.stroke();
        }
        ctx.restore();
      }
    }
    for (const pr of projectiles) {
      const pp = toScreen(pr.x, pr.y);
      const pTier = pr.vfxTier !== undefined ? pr.vfxTier : 2;
      const pScale = pr.vfxScale !== undefined ? pr.vfxScale : 1.0;
      const pAlpha = pr.vfxAlpha !== undefined ? pr.vfxAlpha : 1.0;
      const wImg = pTier >= 4
        ? ((pr.martialId && spriteAssets.vfx['slash_' + pr.martialId]) || (pr.vfxKey ? spriteAssets.vfx[pr.vfxKey] : null))
        : null;
      ctx.save(); ctx.translate(pp.x, pp.y - 18); ctx.rotate(pr.angle);
      ctx.globalAlpha = pAlpha;
      if (wImg) {
        const baseSc = (pr.martialId && spriteAssets.vfx['slash_' + pr.martialId]) ? 0.28 : 0.42;
        const sc = baseSc * pScale;
        ctx.drawImage(wImg, -wImg.width * sc * 0.5, -wImg.height * sc * 0.5, wImg.width * sc, wImg.height * sc);
      } else {
        ctx.fillStyle = pTier === 3 ? '#d0ebff' : '#f1f3f5';
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = pTier === 3 ? 2.8 : 1.8;
        ctx.beginPath(); ctx.arc(0, 0, (pTier === 3 ? 14 : 10) * pScale, -0.85, 0.85); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(13 * pScale, 0); ctx.lineTo(-8 * pScale, -5 * pScale); ctx.lineTo(-3 * pScale, 0); ctx.lineTo(-8 * pScale, 5 * pScale); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    for (const p of particles) { const sp = toScreen(p.x, p.y); ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, p.life / p.maxLife); ctx.beginPath(); ctx.arc(sp.x, sp.y - 16, p.size, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    // 적/보스 탄막 투사체 렌더링
    for (const p of enemyProjectiles) {
      const sp = toScreen(p.x, p.y);
      if (sp.x < -40 || sp.x > width + 40 || sp.y < -40 || sp.y > height + 40) continue;
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(sp.x, sp.y - 10, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(sp.x, sp.y - 10, p.radius * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const curZoneTint = getCurrentZone().tint;
    if (curZoneTint) {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.fillStyle = curZoneTint;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    // 지역별 환경 파티클 (안개/반딧불 · 협곡 모래바람/불티 · 비경 마기/재)
    {
      const zKey = player.zoneId || 'FIELD';
      const ambCount = userSettings.graphics === 'low' ? 12 : 26;
      const t = state.time;
      ctx.save();
      for (let i = 0; i < ambCount; i++) {
        const seed = (i + 1) * 137.508;
        if (zKey === 'CANYON') {
          const px = ((seed * 19 + t * (95 + (i % 5) * 28)) % (width + 80)) - 40;
          const py = ((seed * 31 + t * (16 + (i % 3) * 9) + Math.sin(t * 2 + i) * 14) % (height + 40)) - 20;
          if (i % 4 === 0) {
            ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 5 + i);
            ctx.fillStyle = '#ffa94d';
            ctx.beginPath(); ctx.arc(px, py, 1.8 + (i % 2), 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.globalAlpha = 0.22;
            ctx.strokeStyle = '#d99a66';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 20 + (i % 3) * 10, py + 4); ctx.stroke();
          }
        } else if (zKey === 'SANCTUM') {
          const px = ((seed * 23 + Math.sin(t * 1.3 + i) * 28) % width + width) % width;
          const py = height - (((seed * 17 + t * (28 + (i % 4) * 12)) % (height + 40)) - 20);
          ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 3 + i * 1.7);
          ctx.fillStyle = i % 3 === 0 ? '#ff6b6b' : '#c084fc';
          ctx.beginPath(); ctx.arc(px, py, 1.7 + (i % 3) * 0.9, 0, Math.PI * 2); ctx.fill();
        } else {
          const px = ((seed * 29 + Math.sin(t * 0.7 + i) * 32 + t * 10) % (width + 40)) - 20;
          const py = ((seed * 13 + Math.cos(t * 0.9 + i * 1.3) * 22 + t * 6) % (height + 40)) - 20;
          ctx.globalAlpha = 0.28 + 0.28 * Math.sin(t * 2.2 + i);
          ctx.fillStyle = i % 3 === 0 ? '#d8f5a2' : '#ffe066';
          ctx.beginPath(); ctx.arc(px, py, 1.5 + (i % 2) * 1.1, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.lineJoin = 'round';
    for (const ft of floatingTexts) {
      const sp = toScreen(ft.x, ft.y);
      ctx.font = `900 ${ft.size}px 'Noto Serif KR', sans-serif`;
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, ft.life * 2);
      ctx.lineWidth = Math.max(3, Math.round(ft.size * 0.22));
      ctx.strokeStyle = 'rgba(10, 8, 6, 0.92)';
      ctx.strokeText(ft.text, sp.x, sp.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sp.x, sp.y);
    }
    ctx.globalAlpha = 1;

    // 이동형(플로팅) 조이스틱은 터치 입력만 유지하고 화면 이미지는 표시하지 않음
    ctx.restore();
    renderMinimap();
  }

  function drawWorldProp(p) {
    const sp = toScreen(p.x, p.y);
    if (sp.x < -320 || sp.x > width + 320 || sp.y < -320 || sp.y > height + 260) return;
    const kindScale = p.kind === 'SANCTUM' ? 1.28 : (p.kind === 'PINE' ? 1.25 : (p.kind === 'BAMBOO' ? 1.18 : (p.kind === 'DUMMY' ? 0.82 : 1.0)));
    ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(p.scale * kindScale, p.scale * kindScale);

    // 모든 사물·건물·동산·난간·항아리에 방향성 투영 그림자 & 접지 음영 적용
    const shadowRadX = p.kind === 'SANCTUM' ? 62 : (p.kind === 'MOUND' ? 34 : (p.kind === 'RAILING' ? 24 : 22));
    const shadowRadY = p.kind === 'SANCTUM' ? 28 : (p.kind === 'MOUND' ? 18 : (p.kind === 'RAILING' ? 10 : 12));
    const shadowHeight = p.kind === 'SANCTUM' ? 1.45 : (p.kind === 'PINE' || p.kind === 'BAMBOO' ? 1.25 : 0.85);
    drawUniversalCastShadow(ctx, 0, 0, shadowRadX, shadowRadY, shadowHeight, 0.5);

    let propKey = p.kind;
    if (p.kind !== 'SANCTUM') {
      const zKey = player.zoneId || 'FIELD';
      if (zKey === 'CANYON') {
        if (p.kind === 'ROCK') propKey = 'ROCK_CANYON';
        else if (p.kind === 'PINE' || p.kind === 'BAMBOO') propKey = 'TREE_CANYON';
        else if (p.kind === 'BRAZIER_URN') propKey = 'BRAZIER_CANYON';
      } else if (zKey === 'SANCTUM') {
        if (p.kind === 'ROCK') propKey = 'ROCK_SANCTUM';
        else if (p.kind === 'PINE' || p.kind === 'BAMBOO') propKey = 'PILLAR_SANCTUM';
        else if (p.kind === 'BRAZIER_URN') propKey = 'BRAZIER_SANCTUM';
      } else if (zKey === 'ARENA') {
        if (p.kind === 'PINE' || p.kind === 'BAMBOO') propKey = 'BANNER_ARENA';
        else if (p.kind === 'ROCK') propKey = 'ROCK_CANYON';
      }
    }
    const propImg = p.kind === 'SANCTUM' ? spriteAssets.sanctum[state.faction.key] : (spriteAssets.props[propKey] || spriteAssets.props[p.kind]);
    if (propImg) {
      const yOffset = p.kind === 'SANCTUM' ? 26 : 12;
      ctx.drawImage(propImg, -propImg.width / 2, -propImg.height + yOffset);
      ctx.restore();
      return;
    }

    if (p.kind === 'SANCTUM') {
      const fKey = state.faction.key;
      if (fKey === 'JEONGPA') {
        ctx.fillStyle = '#5c3a21'; ctx.fillRect(-38, -56, 8, 56); ctx.fillRect(30, -56, 8, 56);
        ctx.fillStyle = '#2b3035'; ctx.strokeStyle = '#74c0fc'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-54, -52); ctx.lineTo(0, -86); ctx.lineTo(54, -52); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (fKey === 'CHEONMA') {
        ctx.fillStyle = '#252124'; ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 1.5;
        ctx.fillRect(-36, -42, 72, 42); ctx.strokeRect(-36, -42, 72, 42);
        ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(-28, -48, 7, 0, Math.PI * 2); ctx.arc(28, -48, 7, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#4a3219'; ctx.strokeStyle = '#ffa94d'; ctx.lineWidth = 1.5;
        ctx.fillRect(-32, -62, 6, 62); ctx.fillRect(26, -62, 6, 62);
        ctx.fillRect(-36, -54, 72, 16); ctx.strokeRect(-36, -54, 72, 16);
      }
    } else if (p.kind === 'MOUND') {
      const moundGrad = ctx.createRadialGradient(-8, -14, 4, 0, -6, 36);
      moundGrad.addColorStop(0, '#4c6137'); moundGrad.addColorStop(0.65, '#334224'); moundGrad.addColorStop(1, '#1c2414');
      ctx.fillStyle = moundGrad; ctx.strokeStyle = '#141910'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, -5, 34, 17, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (p.kind === 'RAILING') {
      ctx.fillStyle = '#5c6158'; ctx.strokeStyle = '#262924'; ctx.lineWidth = 1.4;
      ctx.fillRect(-20, -20, 40, 6); ctx.strokeRect(-20, -20, 40, 6);
      ctx.fillRect(-18, -14, 6, 14); ctx.strokeRect(-18, -14, 6, 14);
      ctx.fillRect(12, -14, 6, 14); ctx.strokeRect(12, -14, 6, 14);
    } else if (p.kind === 'BRAZIER_URN') {
      const urnGrad = ctx.createLinearGradient(-10, -24, 10, 0);
      urnGrad.addColorStop(0, '#8c6d3f'); urnGrad.addColorStop(0.5, '#5c4627'); urnGrad.addColorStop(1, '#2b2011');
      ctx.fillStyle = urnGrad; ctx.strokeStyle = '#1c150b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, -11, 10, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath(); ctx.arc(0, -24, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'DUMMY') {
      ctx.fillStyle = '#6e4c2a'; ctx.strokeStyle = '#2b1d0e'; ctx.lineWidth = 1.5;
      ctx.fillRect(-5, -48, 10, 48); ctx.strokeRect(-5, -48, 10, 48);
      ctx.fillRect(-18, -36, 36, 6); ctx.fillRect(-15, -22, 30, 5);
    } else if (p.kind === 'PINE') {
      ctx.fillStyle = '#4a3520'; ctx.fillRect(-5, -46, 10, 46);
      ctx.fillStyle = '#233d1e';
      ctx.beginPath(); ctx.ellipse(0, -52, 28, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#32542b';
      ctx.beginPath(); ctx.ellipse(-6, -62, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'BAMBOO') {
      ctx.strokeStyle = '#3d6b2c'; ctx.lineWidth = 3.5;
      [-8, 0, 7].forEach((bx, idx) => {
        ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx + idx - 1, -58 - idx * 6); ctx.stroke();
      });
    } else {
      ctx.fillStyle = '#4d5449'; ctx.strokeStyle = '#252923'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, -8, 14, Math.PI, Math.PI * 2); ctx.lineTo(15, 0); ctx.lineTo(-15, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function getHeroSkinKey() {
    const curM = getCurrentMartial();
    const fKey = state.faction.key;
    if (curM && curM.kind === '도법') {
      const bKey = fKey === 'JEONGPA' ? 'hero_blade_jeongpa' : (fKey === 'SAPA' ? 'hero_blade_sapa' : 'hero_blade_cheonma');
      if (spriteAssets.loaded && spriteAssets[bKey] && spriteAssets[bKey].idle && spriteAssets[bKey].idle.length > 0) return bKey;
    }
    const a = player.equipped.ARMOR;
    const w = player.equipped.WEAPON;
    const aRar = a ? a.rarity.key : null;
    const wRar = w ? w.rarity.key : null;
    const isHigh = aRar === 'LEGEND' || wRar === 'LEGEND' || aRar === 'EPIC' || player.realmIdx >= 6;
    const isMid = aRar === 'RARE' || wRar === 'RARE' || wRar === 'EPIC' || aRar === 'COMMON' || player.realmIdx >= 2;

    if (fKey === 'JEONGPA') {
      if (isHigh) return 'hero_jeongpa_high';
      if (isMid) return 'hero_jade';
      return 'hero_low';
    } else if (fKey === 'SAPA') {
      if (isHigh) return 'hero_sapa_high';
      if (isMid) return 'hero_mid';
      return 'hero_low';
    } else {
      if (isHigh) return 'hero_high';
      if (isMid) return 'hero_abyss';
      return 'hero_low';
    }
  }

  function getActiveWeaponSprite() {
    if (!spriteAssets.loaded || !spriteAssets.weapons) return null;
    const m = getCurrentMartial();
    const isBlade = m.kind === '도법';
    const isAwk = player.awakened && isHighestMartial(m);
    if (isAwk) return isBlade ? spriteAssets.weapons.blade_dragon : spriteAssets.weapons.sword_awakened;
    if (isBlade) return m.id === 'jp_cheongryong' ? spriteAssets.weapons.blade_dragon : spriteAssets.weapons.blade_dark;
    const fKey = state.faction.key;
    if (fKey === 'SAPA') return spriteAssets.weapons.sword_sapa;
    if (fKey === 'CHEONMA') return spriteAssets.weapons.sword_cheonma;
    return spriteAssets.weapons.sword_jeongpa;
  }

  function getIsoDir5(angle) {
    const deg = (((angle * 180) / Math.PI) % 360 + 360) % 360;
    const sec = Math.round(deg / 45) % 8;
    if (sec === 0) return { key: 'E', flip: false };
    if (sec === 1) return { key: 'SE', flip: false };
    if (sec === 2) return { key: 'S', flip: false };
    if (sec === 3) return { key: 'SE', flip: true };
    if (sec === 4) return { key: 'E', flip: true };
    if (sec === 5) return { key: 'NE', flip: true };
    if (sec === 6) return { key: 'N', flip: false };
    return { key: 'NE', flip: false };
  }

  function lerpAngle(cur, target, t) {
    let diff = ((target - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return cur + diff * Math.max(0, Math.min(1, t));
  }

  function getIsoDir5StableFor(ent, angle) {
    const deg = (((angle * 180) / Math.PI) % 360 + 360) % 360;
    const prevSec = ent && typeof ent._isoSec === 'number' ? ent._isoSec : null;
    if (prevSec !== null) {
      const center = prevSec * 45;
      let diff = ((deg - center + 540) % 360) - 180;
      // 22.5° half-sector + 7° hysteresis deadband prevents boundary flicker
      if (Math.abs(diff) <= 29.5) {
        return getIsoDir5((prevSec * 45 * Math.PI) / 180);
      }
    }
    const nextSec = Math.round(deg / 45) % 8;
    if (ent) ent._isoSec = nextSec;
    return getIsoDir5((nextSec * 45 * Math.PI) / 180);
  }

  function getIsoDir5Stable(angle) {
    return getIsoDir5StableFor(player, angle);
  }

  function getIsoDir4(angle) {
    const deg = (((angle * 180) / Math.PI) % 360 + 360) % 360;
    const sec = Math.round(deg / 45) % 8;
    if (sec === 2) return { key: 'S', flip: false };
    if (sec === 6) return { key: 'N', flip: false };
    if (sec === 3 || sec === 4 || sec === 5) return { key: 'E', flip: true };
    return { key: 'E', flip: false };
  }

  function getIsoDir4StableFor(ent, angle) {
    const deg = (((angle * 180) / Math.PI) % 360 + 360) % 360;
    const prevSec = ent && typeof ent._isoSec4 === 'number' ? ent._isoSec4 : null;
    if (prevSec !== null) {
      const center = prevSec * 45;
      let diff = ((deg - center + 540) % 360) - 180;
      if (Math.abs(diff) <= 29.5) {
        return getIsoDir4((prevSec * 45 * Math.PI) / 180);
      }
    }
    const nextSec = Math.round(deg / 45) % 8;
    if (ent) ent._isoSec4 = nextSec;
    return getIsoDir4((nextSec * 45 * Math.PI) / 180);
  }

  // 한 프레임에 그림 한 장만 불투명하게 그린다.
  // (보행 프레임 교차 합성 + 그림 전환 페이드를 함께 쓰면 이전 자세가 다시 나타나고 몸이 비쳐 보였음)
  function drawEntityFrameBlended(ent, img, flipX, ax, ay, dw, dh, offY) {
    if (!img) return;
    ctx.save();
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -dw * ax, -dh * ay + offY, dw, dh);
    ctx.restore();
  }

  function resolveDirPackPose(pack, ent, angle, walkPhase, isMoving, isAtkPose) {
    const asArr = (v) => (Array.isArray(v) ? v.filter(Boolean) : (v ? [v] : []));
    const atkArr = asArr(pack.ATK);
    if (isAtkPose && atkArr.length > 0) {
      return { img: atkArr[0], altImg: null, altAlpha: 0, flipX: Math.cos(angle) < 0, hasMultiFrame: atkArr.length > 1, isIdleSprite: false };
    }
    const hasDiag = asArr(pack.SE).length > 0 || asArr(pack.NE).length > 0 || asArr(pack.IDLE_SE).length > 0 || asArr(pack.IDLE_NE).length > 0;
    const d = hasDiag ? getIsoDir5StableFor(ent, angle) : getIsoDir4StableFor(ent, angle);
    if (!isMoving) {
      let idleArr = asArr(pack['IDLE_' + d.key]);
      if (idleArr.length === 0) {
        if (d.key === 'NE') idleArr = asArr(pack.IDLE_N).length > 0 ? asArr(pack.IDLE_N) : asArr(pack.IDLE_E);
        else if (d.key === 'SE') idleArr = asArr(pack.IDLE_E).length > 0 ? asArr(pack.IDLE_E) : asArr(pack.IDLE_S);
      }
      if (idleArr.length > 0) {
        return { img: idleArr[0], altImg: null, altAlpha: 0, flipX: d.flip, hasMultiFrame: false, isIdleSprite: true };
      }
    }
    let frames = asArr(pack[d.key]);
    if (isMoving && d.key === 'E') {
      const runE = asArr(pack.RUN_E);
      if (runE.length >= 4) frames = runE;
    }
    if (frames.length === 0) {
      if (d.key === 'NE') frames = asArr(pack.N).length > 0 ? asArr(pack.N) : asArr(pack.E);
      else if (d.key === 'SE') frames = asArr(pack.E).length > 0 ? asArr(pack.E) : asArr(pack.S);
      else frames = asArr(pack.E);
    }
    if (frames.length === 0) frames = asArr(pack.S);
    const isLongRun = frames.length >= 6;
    if (!isMoving || frames.length <= 1) {
      return { img: frames[0] || null, altImg: null, altAlpha: 0, flipX: d.flip, hasMultiFrame: frames.length > 1, isLongRun, isIdleSprite: false };
    }
    const phaseScale = isLongRun ? (frames.length / 2.2) : 1;
    const p = (((walkPhase * phaseScale) % frames.length) + frames.length) % frames.length;
    const i0 = Math.floor(p);
    return { img: frames[i0] || frames[0] || null, altImg: null, altAlpha: 0, flipX: d.flip, hasMultiFrame: true, isLongRun, isIdleSprite: false };
  }

  function resolveDirPackFrame(pack, angle, animPhase, isMoving, isAtkPose) {
    return resolveDirPackPose(pack, null, angle, animPhase * 0.72, isMoving, isAtkPose);
  }

  function drawPlayerEntity() {
    const sp = toScreen(player.x, player.y);
    const gear = getGearStats();
    const w = player.equipped.WEAPON;
    const curM = getCurrentMartial();
    const isBlade = curM.kind === '도법';
    const isAwk = player.awakened && curM.tier === '상승';
    const vfx = getRealmVfxLevel();
    const walkSpd = Math.hypot(player.vx, player.vy);
    const isMoving = walkSpd > 38 && player.dashTimer <= 0;
    const totalZ = player.z;
    const shadowScale = Math.max(0.52, 1 - totalZ / 120);

    drawUniversalCastShadow(ctx, sp.x, sp.y, (isBlade ? 16 : 14) * shadowScale, (isBlade ? 9.5 : 8.5) * shadowScale, 1.1, 0.62);

    // 경지별 발밑 진기 링 (색상·두께 점진 강화)
    ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(1, CONFIG.ISO_SCALE_Y);
    if (vfx.tier >= 1) {
      const auraColors = ['#dee2e6', '#d0ebff', '#74c0fc', '#339af0', '#a78bfa', '#ffd43b', '#ff922b', '#b2f2bb'];
      const auraCol = vfx.tier >= 6 && curM && curM.trueColor ? curM.trueColor : (auraColors[Math.min(7, vfx.tier)] || '#74c0fc');
      const baseR = player.whirlTimer > 0 ? CONFIG.PLAYER.SKILLS.WHIRLWIND.RADIUS * 0.82 : (isBlade ? 17 : 15) + vfx.tier * 1.2;
      const ringW = 1.2 + vfx.tier * 0.85;
      ctx.strokeStyle = auraCol;
      ctx.globalAlpha = Math.min(0.85, 0.22 + vfx.tier * 0.09);
      ctx.lineWidth = ringW;
      ctx.beginPath(); ctx.arc(0, 0, baseR, 0, Math.PI * 2); ctx.stroke();
      if (vfx.tier >= 4) {
        ctx.globalAlpha = Math.min(0.55, 0.16 + (vfx.tier - 3) * 0.09);
        ctx.lineWidth = Math.max(1.6, ringW * 0.45);
        ctx.beginPath(); ctx.arc(0, 0, baseR + 6 + vfx.tier * 0.6, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (player.meditating) {
      const mPulse = 1 + 0.08 * Math.sin(state.time * 4.2);
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#74c0fc';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 34 * mPulse, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(state.time * 1.4);
      ctx.strokeStyle = '#ffe066';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, 26 * mPulse, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    const isDashing = player.dashTimer > 0;
    const stridePhase = isMoving ? player.walkAnimTime * 12 : 0;
    const swingRatio = (player.swingAnim > 0 && player.swingMax > 0) ? Math.max(0, player.swingAnim / player.swingMax) : 0;
    const heroKey = getHeroSkinKey();
    const animKey = player.slamCastTimer > 0 ? 'slam' : ((player.swingAnim > 0 || player.whirlTimer > 0) ? 'slash' : ((isMoving || isDashing) ? 'walk' : 'idle'));
    const assetFrames = spriteAssets.loaded && spriteAssets[heroKey] ? spriteAssets[heroKey][animKey] : null;
    const wImg = getActiveWeaponSprite();

    // 경지별 몸체 호신강기(護身罡氣): 검·나뭇가지 대신 색상과 두께로 위압감 표현
    if (vfx.tier >= 1) {
      const auraColors = ['#dee2e6', '#d0ebff', '#74c0fc', '#339af0', '#a78bfa', '#ffd43b', '#ff922b', '#b2f2bb'];
      const mainCol = vfx.tier >= 6 && curM && curM.trueColor ? curM.trueColor : (auraColors[Math.min(7, vfx.tier)] || '#74c0fc');
      const pulse = 1 + Math.sin(state.time * (2.8 + vfx.tier * 0.25)) * 0.035;
      const rx = (16 + vfx.tier * 1.5) * pulse;
      const ry = (25 + vfx.tier * 1.8) * pulse;
      const thick = 1.6 + vfx.tier * 1.05; // 이류 ~2.6px → 생사경 ~9.0px
      ctx.save();
      ctx.translate(sp.x, sp.y - totalZ - 28);
      // 외곽 호신강기 광채
      ctx.globalAlpha = Math.min(0.28, 0.08 + vfx.tier * 0.03);
      ctx.fillStyle = mainCol;
      ctx.beginPath(); ctx.ellipse(0, 0, rx + thick * 0.6, ry + thick * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      // 메인 호신강기 껍질
      ctx.globalAlpha = Math.min(0.78, 0.22 + vfx.tier * 0.08);
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = thick;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      // 초절정(4)+ 내곽 흰빛 기운 테두리
      if (vfx.tier >= 4) {
        ctx.globalAlpha = Math.min(0.65, 0.20 + (vfx.tier - 3) * 0.11);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.4, thick * 0.32);
        ctx.beginPath(); ctx.ellipse(0, 0, rx - thick * 0.35, ry - thick * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // 생사경(7) 삼중 자연강기 외곽 링
      if (vfx.tier >= 7) {
        ctx.globalAlpha = 0.52;
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(0, 0, rx + 9, ry + 10, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    const isBladeHero = heroKey.startsWith('hero_blade_');
    if (player.hitFlash > 0) {
      ctx.globalAlpha = 0.58;
    }

    const activeHero8 = (state.faction.key === 'CHEONMA' && spriteAssets.hero8_cm && spriteAssets.hero8_cm.S && spriteAssets.hero8_cm.S.length > 0)
      ? spriteAssets.hero8_cm
      : (state.faction.key === 'SAPA' && spriteAssets.hero8_sapa && spriteAssets.hero8_sapa.S && spriteAssets.hero8_sapa.S.length > 0)
        ? spriteAssets.hero8_sapa
        : spriteAssets.hero8;
    const useHero8 = spriteAssets.loaded && activeHero8 && activeHero8.S && activeHero8.S.length > 0 && (
      (state.faction.key === 'SAPA' && activeHero8 === spriteAssets.hero8_sapa) ||
      (state.weaponKind === '검법' && (state.faction.key === 'JEONGPA' || state.faction.key === 'CHEONMA' || heroKey === 'hero_low' || heroKey === 'hero_high' || heroKey === 'hero_jeongpa_high'))
    );
    if (customSheets.hero) {
      const cols = 4, rows = 4;
      const fw = customSheets.hero.width / cols, fh = customSheets.hero.height / rows;
      const col = isMoving ? Math.floor((player.walkAnimTime * 8) % cols) : 0;
      const row = Math.abs(Math.sin(player.angle)) > Math.abs(Math.cos(player.angle))
        ? (Math.sin(player.angle) >= 0 ? 0 : 3)
        : (Math.cos(player.angle) >= 0 ? 2 : 1);
      ctx.drawImage(customSheets.hero, col * fw, row * fh, fw, fh, sp.x - 42, sp.y - player.z - 84, 84, 84);
    } else if (useHero8) {
      const rAng = isDashing ? player.dashAngle : (typeof player.renderAngle === 'number' ? player.renderAngle : player.angle);
      const d5 = getIsoDir5Stable(rAng);
      const cosA = Math.cos(rAng);
      if (Math.abs(cosA) > 0.22) player.facingLeft = cosA < 0;
      const mb = typeof player.moveBlend === 'number' ? player.moveBlend : (isMoving ? 1 : 0);
      const heroMoving = typeof player._isMovingSmooth === 'boolean' ? player._isMovingSmooth : isMoving;
      let img = null;
      let flipX = d5.flip;
      let hop = 0, tilt = 0, sqX = 1, sqY = 1, lungeX = 0;
      const pickDirFrames = (key, fallbackKey) => {
        if (activeHero8[key] && activeHero8[key].length > 0) return activeHero8[key];
        if (key === 'N' && activeHero8.NE && activeHero8.NE.length > 0) return activeHero8.NE;
        if (activeHero8[fallbackKey] && activeHero8[fallbackKey].length > 0) return activeHero8[fallbackKey];
        return activeHero8.S;
      };
      const pickIdleFrame = (key) => {
        const ik = 'IDLE_' + key;
        if (activeHero8[ik] && activeHero8[ik].length > 0) return activeHero8[ik][0];
        if (key === 'NE' && activeHero8.IDLE_N && activeHero8.IDLE_N.length > 0) return activeHero8.IDLE_N[0];
        if (key === 'SE' && activeHero8.IDLE_E && activeHero8.IDLE_E.length > 0) return activeHero8.IDLE_E[0];
        if (activeHero8.IDLE_S && activeHero8.IDLE_S.length > 0) return activeHero8.IDLE_S[0];
        return null;
      };
      // 방향별 다중 프레임 달리기(RUN_E / RUN_SE / RUN_S / RUN_NE / RUN_N). 해당 방향 그림이 있을 때만 사용
      const runList = (activeHero8['RUN_' + d5.key] || []).filter(Boolean);
      const runFrames = runList.length >= 4 ? runList : null;

      const isAtkAnim = animKey === 'slash' || animKey === 'slam';
      if (isAtkAnim) {
        const atkPack = (activeHero8.ATK && activeHero8.ATK.length > 0) ? activeHero8.ATK : [];
        const prog = player.whirlTimer > 0
          ? ((state.time * 7) % 1)
          : (animKey === 'slam' ? (1 - Math.max(0, player.slamCastTimer / CONFIG.PLAYER.SKILLS.RIFT_SLAM.CAST_DELAY)) : Math.min(0.999, Math.max(0, 1 - swingRatio)));
        if (atkPack.length > 0) {
          img = (prog < 0.36 && atkPack[0]) ? atkPack[0] : (atkPack[1] || atkPack[0]);
        } else {
          const fallbackAtk = pickDirFrames('E', 'SE');
          img = fallbackAtk[0];
        }
        const whirlFlip = player.whirlTimer > 0 && (Math.floor(state.time * 10) % 2 === 1);
        flipX = whirlFlip ? !player.facingLeft : player.facingLeft;
        if (prog < 0.36) { tilt = -0.10; sqX = 0.94; sqY = 1.06; lungeX = -4; }
        else { tilt = 0.18; sqX = 1.09; sqY = 0.93; lungeX = Math.sin(Math.min(1, prog) * Math.PI) * 12; }
      } else {
        const breath = Math.sin(state.time * 2.4);
        const idleHop = breath * 0.7;
        const idleSqX = 1 - breath * 0.008;
        const idleSqY = 1 + breath * 0.014;
        const useRun = !!runFrames;
        const walkFps = useRun ? (runFrames.length < 6 ? 7.5 : 12.0) : 5.0;
        const stride = player.walkAnimTime * (useRun ? 5.0 : walkFps) * Math.PI;
        const walkHop = useRun ? Math.sin(stride * 2) * 0.6 : Math.sin(stride * 2) * 1.4;
        const walkTilt = useRun ? 0.025 * Math.abs(cosA) : Math.sin(stride) * 0.018;
        const walkSqX = useRun ? 1 : (1 + Math.cos(stride * 2) * 0.011);
        const walkSqY = useRun ? 1 : (1 - Math.cos(stride * 2) * 0.011);
        hop = idleHop * (1 - mb) + walkHop * mb;
        tilt = walkTilt * mb;
        sqX = idleSqX * (1 - mb) + walkSqX * mb;
        sqY = idleSqY * (1 - mb) + walkSqY * mb;

        if (isDashing) {
          // 경공: 진행 방향의 RUN 프레임이 있으면 고속 달리기, 없으면 같은 방향의 기본 달리기 자세
          if (runFrames) {
            const dashFps = runFrames.length < 6 ? 10.0 : 16.0;
            const fIdx = Math.floor((state.time * dashFps) % runFrames.length);
            img = runFrames[fIdx] || runFrames[0];
          } else {
            img = pickDirFrames(d5.key, 'E')[0];
          }
          hop = -3;
          tilt = 0.2 * Math.abs(cosA);
          sqX = 1.07; sqY = 0.95;
        } else if (heroMoving) {
          const dirFrames = runFrames ? runFrames : pickDirFrames(d5.key, 'E');
          if (dirFrames.length > 1) {
            const p = ((player.walkAnimTime * walkFps) % dirFrames.length + dirFrames.length) % dirFrames.length;
            img = dirFrames[Math.floor(p)] || dirFrames[0];
          } else {
            img = dirFrames[0];
          }
        } else {
          img = pickIdleFrame(d5.key) || pickDirFrames(d5.key, 'S')[0];
        }
      }
      if (img) {
        const baseScale = 0.38;
        const dw = img.width * baseScale;
        const dh = img.height * baseScale;
        const ax = typeof img._ax === 'number' ? img._ax : 0.5;
        const ay = typeof img._ay === 'number' ? img._ay : 1.0;
        ctx.translate(sp.x + cosA * lungeX, sp.y - totalZ + hop);
        ctx.rotate(flipX ? -tilt : tilt);
        ctx.scale(sqX, sqY);
        drawEntityFrameBlended(player, img, flipX, ax, ay, dw, dh, 8);
      }
    } else if (assetFrames && assetFrames.length > 0) {
      let frameIdx = 0;
      const sinA = Math.sin(player.angle);
      const cosA = Math.cos(player.angle);
      if (Math.abs(cosA) > 0.18) player.facingLeft = cosA < 0;
      const isBack = sinA < -0.55;
      const isDown = sinA > 0.65;
      const isPureRunSheet = heroKey === 'hero_mid' || heroKey === 'hero_jade' || heroKey === 'hero_abyss' || heroKey === 'hero_sapa_high' || heroKey.startsWith('hero_blade_');
      let overrideFrames = null;

      if (animKey === 'idle') {
        if (!isPureRunSheet) {
          frameIdx = (isBack && assetFrames.length > 4) ? 4 : 1;
        } else {
          frameIdx = Math.floor((state.time * 2.0) % Math.min(2, assetFrames.length));
        }
      } else if (animKey === 'walk') {
        if (isPureRunSheet) {
          frameIdx = Math.floor((player.walkAnimTime * 7.2) % assetFrames.length);
        } else if (heroKey === 'hero_high' || heroKey === 'hero_jeongpa_high') {
          if (isBack && spriteAssets[heroKey].idle.length >= 7) {
            overrideFrames = spriteAssets[heroKey].idle;
            const backSeq = [4, 5, 6];
            frameIdx = backSeq[Math.floor((player.walkAnimTime * 6.0) % backSeq.length)];
          } else {
            const runSeq = assetFrames.length >= 6 ? [1, 2, 3, 4, 5] : [0, 1, 2];
            frameIdx = runSeq[Math.floor((player.walkAnimTime * 7.0) % runSeq.length)];
          }
        } else {
          // hero_low: 하향 정면(walk_0~1), 상향 후면(walk_5~6), 좌우 측면(walk_3~4)
          if (isDown) {
            frameIdx = Math.floor((player.walkAnimTime * 6.5) % 2);
          } else if (isBack && assetFrames.length >= 7) {
            const upSeq = [5, 6];
            frameIdx = upSeq[Math.floor((player.walkAnimTime * 6.5) % upSeq.length)];
          } else {
            const sideSeq = assetFrames.length >= 5 ? [3, 4] : [2, 3];
            frameIdx = sideSeq[Math.floor((player.walkAnimTime * 6.8) % sideSeq.length)];
          }
        }
      } else if (animKey === 'slash') {
        if (player.whirlTimer > 0) {
          frameIdx = Math.floor((state.time * 16) % assetFrames.length);
        } else {
          const prog = Math.min(0.999, Math.max(0, 1 - swingRatio));
          frameIdx = Math.min(assetFrames.length - 1, Math.floor(prog * assetFrames.length));
        }
      } else {
        const slamProg = Math.min(0.999, Math.max(0, 1 - (player.slamCastTimer / CONFIG.PLAYER.SKILLS.RIFT_SLAM.CAST_DELAY)));
        frameIdx = Math.min(assetFrames.length - 1, Math.floor(slamProg * assetFrames.length));
      }

      const activeList = overrideFrames || assetFrames;
      const img = activeList[frameIdx] || activeList[0];
      if (img) {
        const baseScale = isBladeHero ? 0.33 : 0.37;
        const breathY = animKey === 'idle' ? (1 + Math.sin(state.time * 2.8) * 0.01) : 1;
        const stepFwd = (animKey === 'slash' && player.whirlTimer <= 0) ? Math.sin(Math.min(1, 1 - swingRatio) * Math.PI) * 5 : 0;
        const dw = img.width * baseScale;
        const dh = img.height * baseScale * breathY;
        const ax = img._ax !== undefined ? img._ax : 0.5;
        const ay = img._ay !== undefined ? img._ay : (isBladeHero ? 0.96 : 0.95);

        ctx.translate(sp.x + cosA * stepFwd, sp.y - totalZ);
        if (animKey === 'slash' && player.whirlTimer <= 0 && player.comboStep === 2) {
          ctx.rotate(cosA >= 0 ? -0.04 : 0.04);
        }
        const whirlFlip = player.whirlTimer > 0 && (Math.floor(state.time * 8) % 2 === 1);
        const faceLeft = whirlFlip ? !player.facingLeft : player.facingLeft;
        if (faceLeft) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw * ax, -dh * ay + 3, dw, dh);
      }
    } else {
      const sprite = getBakedHDWarriorSprite(player.angle, stridePhase, swingRatio, player.swingDir, gear, player.whirlTimer > 0);
      ctx.drawImage(sprite, sp.x - 62, sp.y - totalZ - 122);
    }
    ctx.restore();

    const headY = sp.y - totalZ - 64;
    ctx.font = '700 11px "Noto Serif KR", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#000'; ctx.fillText(state.faction.guildTitle, sp.x + 1, headY - 12);
    ctx.fillStyle = state.faction.themeColor; ctx.fillText(state.faction.guildTitle, sp.x, headY - 13);

    const rName = state.faction.realms[player.realmIdx];
    ctx.font = '800 12px "Noto Serif KR", sans-serif';
    ctx.fillStyle = '#000'; ctx.fillText(rName, sp.x + 1, headY + 1);
    ctx.fillStyle = '#ffffff'; ctx.fillText(rName, sp.x, headY);
  }

  function drawWildCreatureEntity(e) {
    const sp = toScreen(e.x, e.y);
    if (sp.x < -160 || sp.x > width + 160 || sp.y < -160 || sp.y > height + 160) return;
    const spec = WILD_CREATURES[e.type], sc = spec.scale;
    const isMoving = Math.hypot(e.vx, e.vy) > 12;
    const stridePhase = isMoving ? e.animPhase * 1.4 : e.animPhase * 0.4;

    drawUniversalCastShadow(ctx, sp.x, sp.y, 15 * sc, 9 * sc, 0.95, 0.58);

    const mKey = spec.spriteKey || (e.type === 'ALPHA_WOLF' ? 'WOLF' : e.type);
    const mobFrames = spriteAssets.loaded ? spriteAssets.monsters[mKey] : null;
    const isBoss = !!spec.isBoss;
    const bossFrames = isBoss && spriteAssets.loaded ? spriteAssets.miniboss : null;

    // 보스 / 원거리 공격 바닥 텔레그래프 경고 장판
    if (e.aiState === 'WINDUP' && (isBoss || spec.ranged)) {
      ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(1, CONFIG.ISO_SCALE_Y);
      if (isBoss && e.bossPattern === 2) {
        const aoeR = e.type === 'SANCTUM_BOSS' ? 168 : 138;
        ctx.fillStyle = 'rgba(255, 50, 50, 0.20)';
        ctx.strokeStyle = 'rgba(255, 90, 90, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, aoeR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        const lineLen = spec.ranged ? Math.min(260, e.attackRange) : 165;
        ctx.strokeStyle = spec.ranged ? 'rgba(255, 160, 60, 0.65)' : 'rgba(255, 80, 80, 0.72)';
        ctx.lineWidth = isBoss ? 4 : 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(e.attackAngle) * lineLen, Math.sin(e.attackAngle) * lineLen); ctx.stroke();
      }
      ctx.restore();
    }

    if (isBoss || e.type === 'ALPHA_WOLF' || spec.tier >= 4) {
      ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(1, CONFIG.ISO_SCALE_Y);
      ctx.strokeStyle = isBoss ? (e.enraged ? '#ff1f1f' : (e.aiState === 'WINDUP' ? '#ff4d4d' : 'rgba(255, 77, 77, 0.75)')) : (spec.tint || 'rgba(255, 60, 60, 0.5)');
      ctx.lineWidth = isBoss ? (e.enraged || e.aiState === 'WINDUP' ? 3.8 : 2.2) : 1.8;
      ctx.beginPath(); ctx.arc(0, 0, isBoss ? 28 : 18, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.scale(sc, sc);
    if (e.hitFlash > 0) ctx.globalAlpha = 0.55;
    const dirBossPack = isBoss && spriteAssets.loaded && spriteAssets.bossDir && spriteAssets.bossDir[e.type];
    const dirMobPack = !isBoss && spriteAssets.loaded && spriteAssets.mobDir && spriteAssets.mobDir[mKey];
    const customBossImg = isBoss && spriteAssets.loaded && spriteAssets.bosses && spriteAssets.bosses[e.type];
    const isSingleMob = !isBoss && (dirMobPack || (mobFrames && mobFrames.length === 1));
    if (dirBossPack && dirBossPack.E) {
      const isAtkPose = e.attackAnimTimer > 0 || e.aiState === 'WINDUP';
      const rAng = typeof e.renderAngle === 'number' ? e.renderAngle : e.angle;
      const eMoving = typeof e._isMovingSmooth === 'boolean' ? e._isMovingSmooth : isMoving;
      const mb = typeof e.moveBlend === 'number' ? e.moveBlend : (eMoving ? 1 : 0);
      const wPhase = typeof e.walkPhase === 'number' ? e.walkPhase : e.animPhase * 0.72;
      const { img, altImg, altAlpha, flipX, hasMultiFrame } = resolveDirPackPose(dirBossPack, e, rAng, wPhase, eMoving, isAtkPose);
      if (img) {
        const stride = wPhase * Math.PI;
        const hopAmp = hasMultiFrame ? 1.3 : 1.8;
        const breath = Math.sin(e.animPhase * 0.42);
        const idleHop = breath * 0.65;
        const walkHop = Math.sin(stride * 2) * hopAmp;
        let hop = idleHop * (1 - mb) + walkHop * mb;
        let tilt = (Math.sin(stride) * (hasMultiFrame ? 0.018 : 0.024)) * mb;
        let sqX = (1 - breath * 0.008) * (1 - mb) + (1 + Math.cos(stride * 2) * (hasMultiFrame ? 0.010 : 0.015)) * mb;
        let sqY = (1 + breath * 0.012) * (1 - mb) + (1 - Math.cos(stride * 2) * (hasMultiFrame ? 0.010 : 0.015)) * mb;
        let lungeX = 0;
        if (e.attackAnimTimer > 0) { tilt = 0.16; sqX = 1.09; sqY = 0.94; lungeX = 12; }
        else if (e.aiState === 'WINDUP') { tilt = -0.10; sqX = 0.95; sqY = 1.05; lungeX = -4; }
        else if (e.hitFlash > 0) { tilt = -0.12; }
        const bScale = 0.50;
        const dw = img.width * bScale, dh = img.height * bScale;
        ctx.translate(flipX ? -lungeX : lungeX, hop);
        ctx.rotate(flipX ? -tilt : tilt);
        ctx.scale(sqX, sqY);
        if (e.enraged) ctx.filter = 'drop-shadow(0 0 12px rgba(255, 50, 50, 0.9))';
        else if (e.aiState === 'WINDUP') ctx.filter = `drop-shadow(0 0 10px ${spec.projColor || '#ff6b6b'})`;
        drawEntityFrameBlended(e, img, flipX, 0.5, 1.0, dw, dh, 10, altImg, altAlpha);
        ctx.filter = 'none';
      }
    } else if (customBossImg && customBossImg.width > 0) {
      const stride = e.animPhase * 0.85;
      const hop = isMoving ? Math.sin(stride * 2) * 2.0 : Math.sin(e.animPhase * 0.5) * 1.2;
      let tilt = isMoving ? Math.sin(stride) * 0.03 : 0;
      let sqX = isMoving ? 1 + Math.cos(stride * 2) * 0.018 : 1 - Math.sin(e.animPhase * 0.5) * 0.01;
      let sqY = isMoving ? 1 - Math.cos(stride * 2) * 0.018 : 1 + Math.sin(e.animPhase * 0.5) * 0.014;
      let lungeX = 0;
      if (e.attackAnimTimer > 0) { tilt = 0.16; sqX = 1.09; sqY = 0.94; lungeX = 10; }
      else if (e.aiState === 'WINDUP') { tilt = -0.10; sqX = 0.95; sqY = 1.05; lungeX = -4; }
      else if (e.hitFlash > 0) { tilt = -0.12; }
      const bScale = 0.56;
      const dw = customBossImg.width * bScale, dh = customBossImg.height * bScale;
      if (Math.cos(e.angle) < 0) ctx.scale(-1, 1);
      ctx.translate(lungeX, hop);
      ctx.rotate(tilt);
      ctx.scale(sqX, sqY);
      if (e.enraged) ctx.filter = 'drop-shadow(0 0 12px rgba(255, 50, 50, 0.9))';
      else if (e.aiState === 'WINDUP') ctx.filter = `drop-shadow(0 0 10px ${spec.projColor || '#ff6b6b'})`;
      ctx.drawImage(customBossImg, -dw / 2, -dh + 10, dw, dh);
      ctx.filter = 'none';
    } else if (isBoss && bossFrames && bossFrames.idle && bossFrames.idle.length > 0) {
      let anim = 'idle';
      if (e.hitFlash > 0 && bossFrames.hit.length > 0) anim = 'hit';
      else if (e.aiState === 'WINDUP' && bossFrames.aura.length > 0) anim = 'aura';
      else if (e.attackAnimTimer > 0) anim = e.bossPattern === 1 ? 'dash' : (e.bossPattern === 2 ? 'burst' : 'slash');
      else if (isMoving) anim = 'walk';
      const list = bossFrames[anim] && bossFrames[anim].length > 0 ? bossFrames[anim] : bossFrames.idle;
      const fIdx = Math.floor((e.animPhase * (anim === 'idle' ? 0.55 : 1.35)) % list.length);
      const img = list[fIdx] || list[0];
      if (img) {
        const bScale = 0.50;
        const dw = img.width * bScale, dh = img.height * bScale;
        if (Math.cos(e.angle) < 0) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw / 2, -dh + 6, dw, dh);
      }
    } else if (dirMobPack && dirMobPack.E) {
      const isAtkPose = e.attackAnimTimer > 0 || e.aiState === 'WINDUP';
      const rAng = typeof e.renderAngle === 'number' ? e.renderAngle : e.angle;
      const eMoving = typeof e._isMovingSmooth === 'boolean' ? e._isMovingSmooth : isMoving;
      const mb = typeof e.moveBlend === 'number' ? e.moveBlend : (eMoving ? 1 : 0);
      const wPhase = typeof e.walkPhase === 'number' ? e.walkPhase : e.animPhase * 0.72;
      const { img, altImg, altAlpha, flipX, hasMultiFrame } = resolveDirPackPose(dirMobPack, e, rAng, wPhase, eMoving, isAtkPose);
      if (img) {
        const mScale = 0.46;
        const dw = img.width * mScale, dh = img.height * mScale;
        const stride = wPhase * Math.PI;
        const isRabbit = mKey === 'RABBIT';
        const breath = Math.sin(e.animPhase * 0.44);
        const idleHop = breath * 0.6;
        const walkHop = isRabbit ? -Math.abs(Math.sin(stride)) * 3.8 : Math.sin(stride * 2) * (hasMultiFrame ? 1.2 : 1.6);
        let hop = idleHop * (1 - mb) + walkHop * mb;
        let tilt = (Math.sin(stride) * (hasMultiFrame ? 0.018 : 0.026)) * mb;
        let sqX = (1 - breath * 0.008) * (1 - mb) + (1 + Math.cos(stride * 2) * (hasMultiFrame ? 0.009 : 0.015)) * mb;
        let sqY = (1 + breath * 0.012) * (1 - mb) + (1 - Math.cos(stride * 2) * (hasMultiFrame ? 0.009 : 0.015)) * mb;
        let lungeX = 0;
        if (e.attackAnimTimer > 0) { tilt = 0.16; sqX = 1.09; sqY = 0.94; lungeX = 10; }
        else if (e.aiState === 'WINDUP') { tilt = -0.11; sqX = 0.95; sqY = 1.05; lungeX = -4; }
        else if (e.hitFlash > 0) { tilt = -0.12; }
        ctx.translate(flipX ? -lungeX : lungeX, hop);
        ctx.rotate(flipX ? -tilt : tilt);
        ctx.scale(sqX, sqY);
        if (e.aiState === 'WINDUP') ctx.filter = `drop-shadow(0 0 8px ${spec.projColor || '#ff922b'})`;
        drawEntityFrameBlended(e, img, flipX, 0.5, 1.0, dw, dh, 8, altImg, altAlpha);
        ctx.filter = 'none';
      }
    } else if (customSheets.monster) {
      const cols = 4, rows = 4;
      const fw = customSheets.monster.width / cols, fh = customSheets.monster.height / rows;
      const col = isMoving ? Math.floor((e.animPhase * 1.2) % cols) : 0;
      const row = Math.min(rows - 1, Math.max(0, e.tier - 1));
      if (Math.cos(e.angle) < 0) ctx.scale(-1, 1);
      ctx.drawImage(customSheets.monster, col * fw, row * fh, fw, fh, -36, -68, 72, 72);
    } else if (mobFrames && mobFrames.length > 0) {
      const fIdx = isMoving ? Math.floor((e.animPhase * 1.2) % mobFrames.length) : 0;
      const img = mobFrames[fIdx] || mobFrames[0];
      if (img) {
        const isSingle = mobFrames.length === 1;
        const mScale = isSingle ? 0.46 : 0.56;
        const dw = img.width * mScale, dh = img.height * mScale;
        if (Math.cos(e.angle) < 0) ctx.scale(-1, 1);
        if (isSingle) {
          const stride = e.animPhase * 0.85;
          const hop = isMoving ? Math.sin(stride * 2) * 1.8 : Math.sin(e.animPhase * 0.55) * 1.0;
          let tilt = isMoving ? Math.sin(stride) * 0.032 : 0;
          let sqX = isMoving ? 1 + Math.cos(stride * 2) * 0.018 : 1 - Math.sin(e.animPhase * 0.55) * 0.01;
          let sqY = isMoving ? 1 - Math.cos(stride * 2) * 0.018 : 1 + Math.sin(e.animPhase * 0.55) * 0.014;
          let lungeX = 0;
          if (e.attackAnimTimer > 0) { tilt = 0.16; sqX = 1.09; sqY = 0.94; lungeX = 9; }
          else if (e.aiState === 'WINDUP') { tilt = -0.11; sqX = 0.95; sqY = 1.05; lungeX = -4; }
          else if (e.hitFlash > 0) { tilt = -0.12; }
          ctx.translate(lungeX, hop);
          ctx.rotate(tilt);
          ctx.scale(sqX, sqY);
          if (e.aiState === 'WINDUP') ctx.filter = `drop-shadow(0 0 8px ${spec.projColor || '#ff922b'})`;
          ctx.drawImage(img, -dw / 2, -dh + 8, dw, dh);
          ctx.filter = 'none';
        } else {
          ctx.drawImage(img, -dw / 2, -dh + 8, dw, dh);
        }
      }
    } else {
      const sprite = getBakedHDCreatureSprite(e.type, e.angle, stridePhase, e.aiState);
      ctx.drawImage(sprite, -60, -88);
    }
    ctx.restore();

    // 피격 시 적 몸통 위 간결한 타격 표시 (평타: 흰색 / 회심: 붉은색)
    if (e.hitFlash > 0) {
      const hfAlpha = Math.min(1, e.hitFlash / 0.16);
      const bodyMidY = sp.y - (isBoss ? 44 : 26 * Math.max(0.75, sc));
      const len = (e.hitCrit ? 14 : 9) * (0.7 + 0.3 * hfAlpha);
      ctx.save();
      ctx.translate(sp.x, bodyMidY);
      ctx.globalAlpha = hfAlpha * 0.92;
      ctx.strokeStyle = e.hitCrit ? '#ff3b3b' : '#ffffff';
      ctx.lineWidth = e.hitCrit ? 3.2 : 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len, -len * 0.65); ctx.lineTo(len, len * 0.65);
      ctx.moveTo(len * 0.7, -len * 0.85); ctx.lineTo(-len * 0.7, len * 0.85);
      ctx.stroke();
      ctx.fillStyle = e.hitCrit ? 'rgba(255,59,59,0.55)' : 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, e.hitCrit ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const topY = isBoss ? (sp.y - 88) : ((spec.ranged || isSingleMob) ? (sp.y - 82 * sc) : (sp.y - 46 * sc));
    ctx.font = isBoss ? '800 12px "Noto Serif KR", sans-serif' : '700 11px sans-serif'; ctx.textAlign = 'center';
    const stateMark = e.aiState === 'CHASE' ? ' [경계]' : (e.aiState === 'RETURN' ? ' [복귀]' : '');
    ctx.fillStyle = '#000'; ctx.fillText(e.name + stateMark, sp.x + 1, topY - 6);
    ctx.fillStyle = isBoss ? '#ff6b6b' : (e.tier >= 3 ? '#ffa94d' : '#d8cfa8'); ctx.fillText(e.name + stateMark, sp.x, topY - 7);

    const bw = isBoss ? 58 : (34 * sc);
    ctx.fillStyle = '#111'; ctx.fillRect(sp.x - bw / 2, topY - 3, bw, isBoss ? 5 : 4);
    ctx.fillStyle = isBoss ? '#ff3b3b' : (e.tier >= 3 ? '#e03131' : '#51cf66');
    ctx.fillRect(sp.x - bw / 2, topY - 3, bw * Math.max(0, e.hp / e.maxHp), isBoss ? 5 : 4);
    const statusIcons = `${e.poisonTimer > 0 ? '☠' : ''}${e.stunTimer > 0 ? '💫' : ''}${e.enraged ? '🔥' : ''}`;
    if (statusIcons) {
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(statusIcons, sp.x + bw / 2 + 4, topY + 2);
    }
  }

  let _lastMinimapTime = 0;
  let worldMapEl = null;
  let worldMapCanvas = null;
  let worldMapCtx = null;

  function ensureWorldMapModal() {
    if (worldMapEl) return;
    worldMapEl = document.createElement('div');
    worldMapEl.id = 'worldMapModal';
    worldMapEl.style.cssText = 'position:fixed;inset:0;z-index:9940;display:none;background:rgba(0,0,0,0.74);align-items:center;justify-content:center;padding:12px;font-family:"Noto Serif KR",system-ui,sans-serif;';
    worldMapEl.innerHTML = `
      <div style="width:100%;max-width:560px;background:rgba(16,13,10,0.97);border:2px solid #e5c687;border-radius:10px;padding:14px 16px;color:#f5e6c8;box-shadow:0 16px 48px rgba(0,0,0,0.85);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;">
          <div id="wmTitle" style="font-size:16px;font-weight:800;color:#ffd43b;">🗺️ 전체 지도</div>
          <div style="display:flex;gap:6px;">
            <button type="button" id="wmBtnZone" style="padding:4px 10px;border:1px solid #c9a66b;border-radius:5px;background:#2f281f;color:#f3e4bd;font-size:11.5px;font-weight:700;cursor:pointer;">지역 이동 (M)</button>
            <button type="button" id="wmBtnClose" style="padding:4px 10px;border:1px solid #b85454;border-radius:5px;background:#5c1d1d;color:#ffd8d8;font-size:11.5px;font-weight:700;cursor:pointer;">닫기</button>
          </div>
        </div>
        <canvas id="worldMapCanvas" width="520" height="390" style="display:block;width:100%;height:auto;border:1px solid #6b593c;border-radius:6px;background:#141811;"></canvas>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;font-size:11px;color:#d8c8a8;margin-top:8px;">
          <span><b style="color:#fff;">●</b> 나</span>
          <span><b style="color:#ffe066;">●</b> 스승</span>
          <span><b style="color:#ff2a2a;">◆</b> 보스</span>
          <span><b style="color:#ff4d4d;">●</b> 정예</span>
          <span><b style="color:#ffa94d;">●</b> 원거리</span>
          <span><b style="color:#74c0fc;">●</b> 일반</span>
          <span><b style="color:#69db7c;">■</b> 이동진</span>
        </div>
      </div>
    `;
    document.body.appendChild(worldMapEl);
    worldMapCanvas = worldMapEl.querySelector('#worldMapCanvas');
    worldMapCtx = worldMapCanvas.getContext('2d');
    worldMapEl.querySelector('#wmBtnClose').addEventListener('click', closeWorldMap);
    worldMapEl.querySelector('#wmBtnZone').addEventListener('click', () => { closeWorldMap(); if (typeof toggleZoneWindow === 'function') toggleZoneWindow(); });
    worldMapEl.addEventListener('click', (e) => { if (e.target === worldMapEl) closeWorldMap(); });
  }

  function openWorldMap() {
    if (!state.started) return;
    ensureWorldMapModal();
    worldMapEl.style.display = 'flex';
    renderWorldMap();
  }

  function closeWorldMap() {
    if (worldMapEl) worldMapEl.style.display = 'none';
  }

  function renderWorldMap() {
    if (!worldMapEl || worldMapEl.style.display === 'none' || !worldMapCtx) return;
    const zKey = player.zoneId || 'FIELD';
    const z = ZONES[zKey] || ZONES.FIELD;
    const titleEl = worldMapEl.querySelector('#wmTitle');
    if (titleEl) titleEl.textContent = `🗺️ ${z.name} · 전체 지도 (${Math.round(player.x)}, ${Math.round(player.y)})`;
    const W = worldMapCanvas.width, H = worldMapCanvas.height;
    worldMapCtx.fillStyle = zKey === 'CANYON' ? '#241610' : (zKey === 'SANCTUM' ? '#140e19' : (zKey === 'ARENA' ? '#241e12' : '#171c14'));
    worldMapCtx.fillRect(0, 0, W, H);

    const cx = W / 2, cy = H / 2;
    const scale = (Math.min(W, H) * 0.45) / CONFIG.ARENA_RADIUS;

    // 전장 외곽 원 & 안전지대 원
    worldMapCtx.strokeStyle = 'rgba(229,198,135,0.55)';
    worldMapCtx.lineWidth = 2;
    worldMapCtx.beginPath(); worldMapCtx.arc(cx, cy, CONFIG.ARENA_RADIUS * scale, 0, Math.PI * 2); worldMapCtx.stroke();
    worldMapCtx.strokeStyle = 'rgba(105,219,124,0.35)';
    worldMapCtx.lineWidth = 1.5;
    worldMapCtx.beginPath(); worldMapCtx.arc(cx + CONFIG.SAFE_ZONE.x * scale, cy + CONFIG.SAFE_ZONE.y * scale, CONFIG.SAFE_ZONE.radius * scale, 0, Math.PI * 2); worldMapCtx.stroke();

    worldMapCtx.fillStyle = zKey === 'CANYON' ? '#6b4730' : (zKey === 'SANCTUM' ? '#4a355c' : '#4e5c47');
    for (const p of worldProps) worldMapCtx.fillRect(cx + p.x * scale - 1, cy + p.y * scale - 1, 2, 2);

    for (const d of lootDrops) {
      worldMapCtx.fillStyle = d.item.rarity.color;
      worldMapCtx.beginPath(); worldMapCtx.arc(cx + d.x * scale, cy + d.y * scale, d.item.rarity.key === 'LEGEND' ? 4 : 2.5, 0, Math.PI * 2); worldMapCtx.fill();
    }

    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const sp = WILD_CREATURES[e.type];
      const mx = cx + e.x * scale, my = cy + e.y * scale;
      if (sp && sp.isBoss) {
        worldMapCtx.fillStyle = '#ff2a2a';
        worldMapCtx.strokeStyle = '#ffe066';
        worldMapCtx.lineWidth = 1.6;
        worldMapCtx.beginPath();
        worldMapCtx.moveTo(mx, my - 7); worldMapCtx.lineTo(mx + 7, my);
        worldMapCtx.lineTo(mx, my + 7); worldMapCtx.lineTo(mx - 7, my);
        worldMapCtx.closePath(); worldMapCtx.fill(); worldMapCtx.stroke();
        worldMapCtx.font = '700 10.5px "Noto Serif KR", sans-serif';
        worldMapCtx.textAlign = 'center';
        worldMapCtx.fillStyle = '#ffe066';
        worldMapCtx.fillText(sp.name.split('[')[0].trim(), mx, my - 10);
      } else if (sp && sp.ranged) {
        worldMapCtx.fillStyle = '#ffa94d';
        worldMapCtx.beginPath(); worldMapCtx.arc(mx, my, 2.8, 0, Math.PI * 2); worldMapCtx.fill();
      } else {
        worldMapCtx.fillStyle = e.tier >= 4 ? '#ff4d4d' : (e.tier === 3 ? '#ff8787' : '#74c0fc');
        worldMapCtx.beginPath(); worldMapCtx.arc(mx, my, e.tier >= 4 ? 3.2 : 2.1, 0, Math.PI * 2); worldMapCtx.fill();
      }
    }

    for (const pt of getZonePortals()) {
      const ptx = cx + pt.x * scale, pty = cy + pt.y * scale;
      worldMapCtx.fillStyle = pt.color;
      worldMapCtx.strokeStyle = '#fff';
      worldMapCtx.lineWidth = 1;
      worldMapCtx.fillRect(ptx - 4, pty - 4, 8, 8);
      worldMapCtx.strokeRect(ptx - 4, pty - 4, 8, 8);
    }

    const gNpc = getGuideNpc();
    worldMapCtx.fillStyle = '#ffe066';
    worldMapCtx.beginPath(); worldMapCtx.arc(cx + gNpc.x * scale, cy + gNpc.y * scale, 4, 0, Math.PI * 2); worldMapCtx.fill();

    // 주인공 위치 및 바라보는 방향
    const px = cx + player.x * scale, py = cy + player.y * scale;
    const pAng = typeof player.angle === 'number' ? player.angle : 0;
    worldMapCtx.strokeStyle = '#ffffff';
    worldMapCtx.lineWidth = 2;
    worldMapCtx.beginPath(); worldMapCtx.moveTo(px, py); worldMapCtx.lineTo(px + Math.cos(pAng) * 11, py + Math.sin(pAng) * 11); worldMapCtx.stroke();
    worldMapCtx.fillStyle = '#ffffff';
    worldMapCtx.strokeStyle = '#000';
    worldMapCtx.lineWidth = 1.5;
    worldMapCtx.beginPath(); worldMapCtx.arc(px, py, 4.5, 0, Math.PI * 2); worldMapCtx.fill(); worldMapCtx.stroke();
  }

  function renderMinimap(force = false) {
    const now = performance.now();
    if (!force && now - _lastMinimapTime < 50) return;
    _lastMinimapTime = now;
    const zKey = player.zoneId || 'FIELD';
    miniCtx.fillStyle = zKey === 'CANYON' ? '#241610' : (zKey === 'SANCTUM' ? '#140e19' : (zKey === 'ARENA' ? '#241e12' : '#171c14'));
    miniCtx.fillRect(0, 0, 156, 116);

    // 주인공 추적 미니맵 (주인공이 항상 중앙에 위치)
    const cx = 78, cy = 58, scale = 0.042;
    const toMx = (wx) => cx + (wx - player.x) * scale;
    const toMy = (wy) => cy + (wy - player.y) * scale;

    // 전장 외곽 원 & 안전지대 테두리
    miniCtx.strokeStyle = 'rgba(229,198,135,0.42)';
    miniCtx.lineWidth = 1.2;
    miniCtx.beginPath(); miniCtx.arc(toMx(0), toMy(0), CONFIG.ARENA_RADIUS * scale, 0, Math.PI * 2); miniCtx.stroke();
    miniCtx.strokeStyle = 'rgba(105,219,124,0.28)';
    miniCtx.lineWidth = 1;
    miniCtx.beginPath(); miniCtx.arc(toMx(CONFIG.SAFE_ZONE.x), toMy(CONFIG.SAFE_ZONE.y), CONFIG.SAFE_ZONE.radius * scale, 0, Math.PI * 2); miniCtx.stroke();

    miniCtx.fillStyle = zKey === 'CANYON' ? '#6b4730' : (zKey === 'SANCTUM' ? '#4a355c' : '#4e5c47');
    for (const p of worldProps) {
      const mx = toMx(p.x), my = toMy(p.y);
      if (mx < -2 || mx > 158 || my < -2 || my > 118) continue;
      miniCtx.fillRect(mx - 1, my - 1, 2, 2);
    }
    for (const d of lootDrops) {
      const mx = toMx(d.x), my = toMy(d.y);
      if (mx < -4 || mx > 160 || my < -4 || my > 120) continue;
      const rk = d.item.rarity.key;
      miniCtx.fillStyle = d.item.rarity.color;
      if (rk === 'LEGEND') {
        miniCtx.beginPath(); miniCtx.arc(mx, my, 3.2, 0, Math.PI * 2); miniCtx.fill();
      } else {
        const sz = rk === 'EPIC' ? 3 : 2;
        miniCtx.fillRect(mx - sz / 2, my - sz / 2, sz, sz);
      }
    }
    let bossRef = null;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const sp = WILD_CREATURES[e.type];
      const mx = toMx(e.x), my = toMy(e.y);
      if (sp && sp.isBoss) {
        bossRef = e;
        if (mx < -10 || mx > 166 || my < -10 || my > 126) continue;
        // 보스 전용 펄스 다이아몬드 표식
        const pulse = 1 + 0.28 * Math.sin(now * 0.008);
        miniCtx.strokeStyle = 'rgba(255, 90, 90, 0.55)';
        miniCtx.lineWidth = 1.1;
        miniCtx.beginPath(); miniCtx.arc(mx, my, 6.5 * pulse, 0, Math.PI * 2); miniCtx.stroke();
        miniCtx.fillStyle = '#ff2a2a';
        miniCtx.strokeStyle = '#ffe066';
        miniCtx.lineWidth = 1.2;
        miniCtx.beginPath();
        miniCtx.moveTo(mx, my - 5); miniCtx.lineTo(mx + 5, my);
        miniCtx.lineTo(mx, my + 5); miniCtx.lineTo(mx - 5, my);
        miniCtx.closePath(); miniCtx.fill(); miniCtx.stroke();
      } else {
        if (mx < -4 || mx > 160 || my < -4 || my > 120) continue;
        if (sp && sp.ranged) {
          miniCtx.fillStyle = '#ffa94d';
          miniCtx.beginPath(); miniCtx.arc(mx, my, 2.6, 0, Math.PI * 2); miniCtx.fill();
        } else {
          miniCtx.fillStyle = e.tier >= 4 ? '#ff4d4d' : (e.tier === 3 ? '#ff8787' : '#74c0fc');
          miniCtx.beginPath(); miniCtx.arc(mx, my, e.tier >= 4 ? 3 : 2, 0, Math.PI * 2); miniCtx.fill();
        }
      }
    }
    for (const pt of getZonePortals()) {
      const ptx = toMx(pt.x), pty = toMy(pt.y);
      if (ptx < -5 || ptx > 161 || pty < -5 || pty > 121) continue;
      miniCtx.fillStyle = pt.color;
      miniCtx.strokeStyle = '#ffffff';
      miniCtx.lineWidth = 0.8;
      miniCtx.fillRect(ptx - 3, pty - 3, 6, 6);
      miniCtx.strokeRect(ptx - 3, pty - 3, 6, 6);
    }
    const gNpc = getGuideNpc();
    const gx = toMx(gNpc.x), gy = toMy(gNpc.y);
    if (gx >= -4 && gx <= 160 && gy >= -4 && gy <= 120) {
      miniCtx.fillStyle = '#ffe066';
      miniCtx.beginPath();
      miniCtx.arc(gx, gy, 3.2, 0, Math.PI * 2);
      miniCtx.fill();
    }

    // 주인공(중앙 고정) + 보스 방향 가이드 화살표
    if (bossRef) {
      const ang = Math.atan2(bossRef.y - player.y, bossRef.x - player.x);
      const ax = cx + Math.cos(ang) * 9.5, ay = cy + Math.sin(ang) * 9.5;
      miniCtx.strokeStyle = '#ff6b6b';
      miniCtx.lineWidth = 1.5;
      miniCtx.beginPath(); miniCtx.moveTo(cx + Math.cos(ang) * 4.5, cy + Math.sin(ang) * 4.5); miniCtx.lineTo(ax, ay); miniCtx.stroke();
    }
    miniCtx.fillStyle = '#ffffff';
    miniCtx.beginPath(); miniCtx.arc(cx, cy, 3, 0, Math.PI * 2); miniCtx.fill();

    if (worldMapEl && worldMapEl.style.display === 'flex') {
      renderWorldMap();
    }
  }

  function renderPortrait() {
    portCtx.clearRect(0, 0, 62, 62);
    portCtx.fillStyle = '#e0b899';
    portCtx.beginPath(); portCtx.arc(31, 35, 16, 0, Math.PI * 2); portCtx.fill();
    portCtx.fillStyle = '#18181b';
    portCtx.beginPath(); portCtx.arc(31, 31, 17, Math.PI * 0.95, Math.PI * 2.05); portCtx.fill();
    portCtx.fillStyle = state.faction.themeColor; portCtx.fillRect(14, 24, 34, 4);
    portCtx.fillStyle = '#1e2226'; portCtx.fillRect(23, 33, 5, 3); portCtx.fillRect(34, 33, 5, 3);
    portCtx.fillStyle = state.faction.robeColor; portCtx.fillRect(14, 48, 34, 14);
  }

  const _hudEls = {};
  const _hudCache = {};
  function _getEl(id) { return _hudEls[id] || (_hudEls[id] = document.getElementById(id)); }
  function _setText(id, val) {
    const s = String(val);
    if (_hudCache[id] === s) return;
    _hudCache[id] = s;
    const el = _getEl(id);
    if (el) el.textContent = s;
  }
  function _setWidth(id, pct) {
    const s = `${pct.toFixed(1)}%`;
    const k = id + '_w';
    if (_hudCache[k] === s) return;
    _hudCache[k] = s;
    const el = _getEl(id);
    if (el) el.style.width = s;
  }
  function _setHeight(id, pct) {
    const s = `${pct.toFixed(1)}%`;
    const k = id + '_h';
    if (_hudCache[k] === s) return;
    _hudCache[k] = s;
    const el = _getEl(id);
    if (el) el.style.height = s;
  }

  function updateSkillSlot(cd, maxCd, maskId, txtId) {
    const ratio = Math.max(0, cd / maxCd);
    _setHeight(maskId, ratio * 100);
    _setText(txtId, cd > 0.05 ? cd.toFixed(1) : '');
  }

  let _lastHudTime = 0;
  function updateHUD(force = false) {
    const now = performance.now();
    if (!force && now - _lastHudTime < 80) return;
    _lastHudTime = now;

    const gear = getGearStats(), f = state.faction, realmName = f.realms[player.realmIdx];
    _setText('uiFactionTag', f.name);
    if (_hudCache._fCol !== f.themeColor) { _hudCache._fCol = f.themeColor; _getEl('uiFactionTag').style.color = f.themeColor; }
    _setText('uiMapName', `🗺️ ${getCurrentZone().name}`); _setText('uiRealmShort', realmName);
    _setText('uiPortraitRealm', realmName.split('·').pop().trim());
    _setText('uiCoords', `<${Math.round(player.x / 10)}, ${Math.round(player.y / 10)}> · 토벌 ${state.kills}`);
    const qDot = _getEl('questDot');
    if (qDot) qDot.style.display = player.canBreakthrough ? 'inline-block' : 'none';
    if (getCurrentZone().isArena) {
      const curW = player.arenaWave || 1;
      const bestW = player.bestArenaWave || 0;
      const nextT = player.arenaNextTimer || 0;
      if (nextT > 0) {
        _setText('uiQuestTitle', `🏆 천하비무대 제 ${curW}관문 준비 중 (최고: ${bestW}관문)`);
        _setText('uiQuestDesc', '잠시 후 더욱 강한 적들이 등장합니다. 숨을 고르십시오.');
        _setText('uiQuestProg', `다음 관문까지 ${nextT.toFixed(1)}초 · 🪙${player.silver || 0} · 💎${player.stones || 0}`);
      } else {
        _setText('uiQuestTitle', `⚔️ 천하비무대 제 ${curW}관문 (최고: ${bestW}관문)`);
        _setText('uiQuestDesc', '모든 강적을 쓰러뜨려 다음 관문과 보상을 쟁취하십시오.');
        _setText('uiQuestProg', `남은 적: ${enemies.filter(e => e.hp > 0).length} · 🪙${player.silver || 0} · 💎${player.stones || 0}`);
      }
    } else if (!player.tutorialDone) {
      const tq = TUTORIAL_QUESTS[Math.min(player.tutorialStep, TUTORIAL_QUESTS.length - 1)];
      const tp = player.tutProgress;
      _setText('uiQuestTitle', `🎓 ${tq.title}`);
      _setText('uiQuestDesc', tq.desc);
      let progStr = '';
      if (player.tutorialStep === 0) progStr = `이동: ${tp.movedDist >= 1 ? '완료' : '대기'} · 경공(Space): ${Math.min(1, tp.dash)} / 1`;
      else if (player.tutorialStep === 1) progStr = `기본 공격(좌클릭/J): ${tp.attack} / 3`;
      else if (player.tutorialStep === 2) progStr = `Q 사용: ${tp.q} / 1 · E 사용: ${tp.e} / 1`;
      else progStr = tp.kills >= 3 ? '✅ 토벌 완료! 스승에게 돌아가 [G] 보고하세요!' : `외곽 야수 토벌: ${tp.kills} / 3 마리`;
      _setText('uiQuestProg', progStr);
    } else {
      const activeEv = (typeof EVENT_QUESTS !== 'undefined')
        ? EVENT_QUESTS.find(ev => player.realmIdx >= ev.reqRealm && !(player.claimedEvents || []).includes(ev.id))
        : null;
      if (activeEv) {
        _setText('uiQuestTitle', `⚡ ${activeEv.title}`);
        _setText('uiQuestDesc', activeEv.desc);
        _setText('uiQuestProg', `보상: 🪙${activeEv.rewardSilver} · 💎${activeEv.rewardStones} · 단약+${activeEv.rewardPotions}`);
      } else if (player.questIdx >= f.quests.length - 1 && state.kills >= f.quests[f.quests.length - 1].targetKills) {
        const tIdx = player.trialIdx || 0;
        if (tIdx < TRIAL_QUESTS.length) {
          const tq = TRIAL_QUESTS[tIdx];
          _setText('uiQuestTitle', `🏆 ${tq.title}`);
          _setText('uiQuestDesc', tq.desc);
          _setText('uiQuestProg', `보스: ${player.bossKills || 0}/${tq.reqBoss} · 토벌: ${state.kills}/${tq.reqKills} · 신석[G]/지도[M]`);
        } else {
          _setText('uiQuestTitle', '👑 천하제일 무인 달성!');
          _setText('uiQuestDesc', '비경과 협곡의 보스를 토벌하며 끝없는 수련을 이어가십시오.');
          _setText('uiQuestProg', `총 토벌: ${state.kills} · 보스 토벌: ${player.bossKills || 0}회`);
        }
      } else {
        const qData = f.quests[Math.min(player.questIdx, f.quests.length - 1)];
        _setText('uiQuestTitle', `📜 ${qData.title}`); _setText('uiQuestDesc', qData.desc);
        const qKillsShown = Math.min(state.kills, qData.targetKills);
        _setText('uiQuestProg', `토벌: ${qKillsShown} / ${qData.targetKills} 마리 · 수련도: ${Math.min(100, Math.floor((player.exp / player.nextExp) * 100))}%`);
      }
    }
    const gNpc = getGuideNpc();
    const nearPortal = getNearestPortal(96);
    const nearNpc = Math.hypot(player.x - gNpc.x, player.y - gNpc.y) <= 160;
    const talkBtn = _getEl('btnTalkNpc');
    if (talkBtn) {
      const showTalk = !!nearPortal || nearNpc || isTutorialReadyToReport();
      talkBtn.style.display = showTalk ? 'block' : 'none';
      if (nearPortal) talkBtn.innerHTML = `⛩️ [${nearPortal.label}] 이동 신석 <span class="pc-key-hint">(G키)</span>`;
      else if (isTutorialReadyToReport()) talkBtn.innerHTML = `❗ ${gNpc.name}에게 수련 보고 <span class="pc-key-hint">(G키)</span>`;
      else talkBtn.innerHTML = `💬 ${gNpc.name}과 대화하기 <span class="pc-key-hint">(G키)</span>`;
    }
    _setText('uiHpText', `${Math.ceil(player.hp)} / ${player.maxHp}`); _setWidth('uiHpBar', (player.hp / player.maxHp) * 100);
    _setText('uiMpText', player.meditating
      ? `🧘 운기조식 · 내공 ${Math.floor(player.stamina)} / ${player.maxStamina}`
      : `내공 ${Math.floor(player.stamina)} / ${player.maxStamina}`);
    _setWidth('uiStaminaBar', (player.stamina / player.maxStamina) * 100);
    const expPct = Math.min(100, (player.exp / player.nextExp) * 100);
    _setWidth('uiExpBar', expPct);
    _setText('uiExpText', player.canBreakthrough ? '⚡ 돌파 가능 (R키 또는 좌상단 버튼)' : `경지 수련 ${Math.floor(expPct)}%`);
    const minDc = 24 + gear.bonusAtk, maxDc = 58 + Math.round(gear.bonusAtk * 1.5);
    _setText('uiStatFaction', f.shortName); _setText('uiStatAtk', `${minDc}-${maxDc}`);
    _setText('uiStatDef', `${4 + gear.defense}-${8 + gear.defense * 2}`); _setText('uiStatCrit', `${Math.round(gear.critChance * 100)}%`);
    _setText('potionCount', `단약 ${player.potions}`);
    _setText('skName1', getActiveSkillName(0)); _setText('skName2', getActiveSkillName(1)); _setText('skName3', getActiveSkillName(2));
    _setText('skName4', getActiveSkillName(3)); _setText('skName5', getActiveSkillName(4));
    const curM = getCurrentMartial();
    const atkIconEl = _hudEls._atkIcon || (_hudEls._atkIcon = document.querySelector('#slotAttack .q-icon'));
    const iconKey = curM ? (curM.iconId || curM.id) : 'jp_yukap';
    if (atkIconEl && curM && atkIconEl.dataset.mid !== curM.id) {
      atkIconEl.dataset.mid = curM.id;
      atkIconEl.innerHTML = `<img src="assets/sprites/icon_${iconKey}.webp" style="width:24px;height:24px;object-fit:contain;border-radius:4px;vertical-align:middle;">`;
    }
    const dashNameEl = _hudEls._dashName || (_hudEls._dashName = document.querySelector('#slotDash .q-name'));
    const bobeopName = getCurrentBobeop();
    if (dashNameEl && _hudCache._bobeop !== bobeopName) { _hudCache._bobeop = bobeopName; dashNameEl.textContent = bobeopName; }
    const badge = _getEl('bagBadge');
    if (player.unseenLootCount > 0) {
      if (_hudCache._bagVis !== '1') { _hudCache._bagVis = '1'; badge.style.display = 'inline-block'; }
      _setText('bagBadge', player.unseenLootCount);
    } else if (_hudCache._bagVis !== '0') {
      _hudCache._bagVis = '0'; badge.style.display = 'none';
    }
    const comboBox = _getEl('comboBox');
    if (state.combo >= 2) {
      if (_hudCache._comboOn !== '1') { _hudCache._comboOn = '1'; comboBox.classList.add('active'); }
      _setText('comboNum', state.combo);
    } else if (_hudCache._comboOn !== '0') {
      _hudCache._comboOn = '0'; comboBox.classList.remove('active');
    }
    const whirlOn = player.whirlTimer > 0;
    if (_hudCache._whirlOn !== whirlOn) { _hudCache._whirlOn = whirlOn; _getEl('slotWhirl').classList.toggle('active-glow', whirlOn); }
    const domOn = player.domainTimer > 0;
    if (_hudCache._domOn !== domOn) { _hudCache._domOn = domOn; _getEl('slotDomain').classList.toggle('active-glow', domOn); }
    updateSkillSlot(player.whirlCooldown, CONFIG.PLAYER.SKILLS.WHIRLWIND.COOLDOWN, 'cdWhirl', 'txtWhirl');
    updateSkillSlot(player.slamCooldown, CONFIG.PLAYER.SKILLS.RIFT_SLAM.COOLDOWN, 'cdSlam', 'txtSlam');
    updateSkillSlot(player.waveCooldown, CONFIG.PLAYER.SKILLS.SWORD_WAVE.COOLDOWN, 'cdWave', 'txtWave');
    const lockWaveEl = _getEl('lockWave');
    if (lockWaveEl) lockWaveEl.style.display = player.realmIdx < 5 ? 'flex' : 'none';
    updateSkillSlot(player.domainCooldown, CONFIG.PLAYER.SKILLS.SWORD_DOMAIN.COOLDOWN, 'cdDomain', 'txtDomain');
    const lockDomainEl = _getEl('lockDomain');
    if (lockDomainEl) lockDomainEl.style.display = player.realmIdx < 5 ? 'flex' : 'none';
    updateSkillSlot(player.dashCooldown, CONFIG.PLAYER.DASH_COOLDOWN, 'cdDash', 'txtDash');
    _setHeight('cdPotion', Math.max(0, player.potionCooldown / 3.0) * 100);

    // 모바일 듀얼 썸 패드 상태 동기화 (정사대전 활성 시 jeongsa.js가 전담)
    if (!window.__jeongsaActive) {
      updateSkillSlot(player.whirlCooldown, CONFIG.PLAYER.SKILLS.WHIRLWIND.COOLDOWN, 'mCdWhirl', 'mTxtWhirl');
      updateSkillSlot(player.slamCooldown, CONFIG.PLAYER.SKILLS.RIFT_SLAM.COOLDOWN, 'mCdSlam', 'mTxtSlam');
      updateSkillSlot(player.waveCooldown, CONFIG.PLAYER.SKILLS.SWORD_WAVE.COOLDOWN, 'mCdWave', 'mTxtWave');
      updateSkillSlot(player.domainCooldown, CONFIG.PLAYER.SKILLS.SWORD_DOMAIN.COOLDOWN, 'mCdDomain', 'mTxtDomain');
      updateSkillSlot(player.dashCooldown, CONFIG.PLAYER.DASH_COOLDOWN, 'mCdDash', 'mTxtDash');
      _setHeight('mCdPot', Math.max(0, player.potionCooldown / 3.0) * 100);
      _setText('mPotCnt', String(player.potions));
      const mLockWaveEl = _getEl('mLockWave');
      if (mLockWaveEl) mLockWaveEl.style.display = player.realmIdx < 5 ? 'flex' : 'none';
      const mLockDomainEl = _getEl('mLockDomain');
      if (mLockDomainEl) mLockDomainEl.style.display = player.realmIdx < 5 ? 'flex' : 'none';
      const mBtnMedEl = _getEl('mBtnMed');
      if (mBtnMedEl) mBtnMedEl.classList.toggle('active', !!player.meditating);

      const qiChecks = [
        ['mBtnWhirl', 'slotWhirl', CONFIG.PLAYER.SKILLS.WHIRLWIND.COST],
        ['mBtnSlam', 'slotSlam', CONFIG.PLAYER.SKILLS.RIFT_SLAM.COST],
        ['mBtnWave', 'slotWave', CONFIG.PLAYER.SKILLS.SWORD_WAVE.COST],
        ['mBtnDomain', 'slotDomain', CONFIG.PLAYER.SKILLS.SWORD_DOMAIN.COST],
        ['mBtnDash', 'slotDash', CONFIG.PLAYER.DASH_COST]
      ];
      for (const [mId, dId, cost] of qiChecks) {
        const lowQi = player.stamina < cost;
        const mEl = _getEl(mId); if (mEl) mEl.classList.toggle('no-qi', lowQi);
        const dEl = _getEl(dId); if (dEl) dEl.classList.toggle('no-qi', lowQi);
      }
    }

    // 보스 전용 상단 대형 체력바
    const bossHud = _getEl('bossHud');
    if (bossHud) {
      let activeBoss = null, bestD = 720;
      for (const e of enemies) {
        if (e.hp <= 0 || !WILD_CREATURES[e.type]?.isBoss) continue;
        const d = Math.hypot(e.x - player.x, e.y - player.y);
        if (d < bestD || e.aiState === 'CHASE' || e.aiState === 'WINDUP' || e.aiState === 'RECOVER') {
          bestD = d;
          activeBoss = e;
        }
      }
      if (activeBoss && state.started && state.running) {
        bossHud.style.display = 'flex';
        _setText('bossHudName', activeBoss.name);
        _setText('bossHudPhase', activeBoss.enraged ? '🔥 광폭화 (2페이즈)' : '1페이즈');
        _setText('bossHudText', `${Math.max(0, Math.ceil(activeBoss.hp))} / ${activeBoss.maxHp}`);
        _setWidth('bossHudFill', Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100));
      } else {
        bossHud.style.display = 'none';
      }
    }
  }

  function gameOver() {
    state.running = false;
    toggleInventory(false);
    toggleSettingsWindow(false);
    toggleZoneWindow(false);
    const bh = document.getElementById('bossHud');
    if (bh) bh.style.display = 'none';
    document.getElementById('modalStats').textContent = `도달 경지: ${state.faction.realms[player.realmIdx]} · 토벌 수: ${state.kills}마리 · 은화: ${player.silver || 0}`;
    document.getElementById('modalOverlay').style.display = 'flex';
  }

  function reviveAtSafeZone() {
    state.running = true;
    player.x = 0; player.y = 0; player.vx = 0; player.vy = 0;
    recalcPlayerMaxHp();
    player.hp = player.maxHp;
    player.stamina = player.maxStamina;
    player.invulnTimer = 1.6;
    player.hitFlash = 0;
    player.meditating = false;
    enemyProjectiles = [];
    document.getElementById('modalOverlay').style.display = 'none';
    sound.playPotion();
    spawnParticles(0, 0, '#74c0fc', 24, 240);
    if (getCurrentZone().isArena) {
      player.arenaWave = 1;
      player.arenaNextTimer = 0;
      spawnArenaWave(1);
      spawnFloatingText(0, -40, '⚔️ 천하비무대 제 1관문부터 재도전! (성장 유지)', '#fcc419', 18);
    } else {
      spawnFloatingText(0, -40, '✨ 안전지대에서 운기조식 복귀! (성장 유지)', '#74c0fc', 18);
    }
    updateHUD(true);
    saveGame(false);
  }

  function resetGame() {
    state.running = true; state.invOpen = false; state.kills = 0; state.combo = 0; state.comboTimer = 0;
    toggleAutoHunt(false);
    state.hitstop = 0; state.shakeTime = 0; state.shakeIntensity = 0;
    Object.keys(keys).forEach(k => { keys[k] = false; });
    player.x = 0; player.y = 0; player.z = 0; player.vx = 0; player.vy = 0; player.realmIdx = 0; player.questIdx = 0; player.exp = 0; player.nextExp = getNextRealmExp(0); player.canBreakthrough = false;
    player.meditating = false;
    player.zoneId = 'FIELD'; player.bossKills = 0; player.trialIdx = 0;
    player.arenaWave = 1; player.bestArenaWave = 0; player.arenaNextTimer = 0;
    player.silver = 0; player.stones = 0;
    player.slotEnh = { WEAPON: 0, ARMOR: 0, RELIC: 0, HEADBAND: 0, BRACELET: 0, RING: 0, BOOTS: 0 };
    player.unlockedAch = [];
    player.claimedEvents = [];
    player.tutorialStep = 0; player.tutorialDone = false;
    player.tutProgress = { movedDist: 0, dash: 0, attack: 0, q: 0, e: 0, f: 0, v: 0, kills: 0 };
    state.npcDialogOpen = false;
    player.potions = 3; player.potionCooldown = 0;
    player.equipped = { WEAPON: null, ARMOR: null, RELIC: null, HEADBAND: null, BRACELET: null, RING: null, BOOTS: null };
    player.inventory = []; player.unseenLootCount = 0;
    const fList = MARTIAL_ARTS[state.faction.key] || MARTIAL_ARTS.JEONGPA;
    const startArt = fList.find(m => m.kind === state.weaponKind) || fList[0];
    player.martialId = startArt.id; player.activeSimbeop = getCurrentSimbeop(0);
    player.martialStars = { [startArt.id]: 1 }; player.martialExp = {}; player.awakened = false; player.enlightenmentKills = 0;
    player.unlockedWeapons = [state.weaponKind]; player.askedSecondWeapon = false; player.chosenHighMartialId = null;
    state.jeoljeongOpen = false;
    state.martialTab = startArt.kind;
    recalcPlayerMaxHp(); player.hp = player.maxHp; player.stamina = player.maxStamina;
    player.comboStep = 0; player.comboWindow = 0; player.attackCooldown = 0; player.swingAnim = 0; player.swingMax = 0.28; player.walkAnimTime = 0; player.facingLeft = false; player.skillCastLock = 0; player.queuedSkill = null;
    player.dashTimer = 0; player.dashCooldown = 0; player.invulnTimer = 0; player.hitFlash = 0;
    player.whirlTimer = 0; player.whirlTickTimer = 0; player.whirlCooldown = 0;
    player.slamCastTimer = 0; player.slamCooldown = 0;
    player.waveCooldown = 0; player.domainTimer = 0; player.domainTickTimer = 0; player.domainCooldown = 0;
    enemies = []; lootDrops = []; slashes = []; shockwaves = []; riftCracks = []; projectiles = []; enemyProjectiles = []; groundBursts = []; particles = []; floatingTexts = []; afterimages = []; groundDecals = [];
    generateWorldProps(); renderPortrait(); updateHUD(true); renderMinimap(true);
    state.martialOpen = false; state.zoneOpen = false;
    document.getElementById('btnBreakthrough').style.display = 'none'; document.getElementById('charWindow').style.display = 'none'; document.getElementById('martialWindow').style.display = 'none'; document.getElementById('zoneWindow').style.display = 'none'; document.getElementById('modalOverlay').style.display = 'none'; document.getElementById('jeoljeongModal').style.display = 'none';
    populateZoneEnemies('FIELD');
  }

  const titleBgImg = new Image();
  titleBgImg.src = 'assets/title_bg_wuxia.webp';
  const titleCanvas = document.getElementById('titleBgCanvas');
  const tctx = titleCanvas ? titleCanvas.getContext('2d') : null;
  const titleMotes = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 97) % 1600,
    y: (i * 173) % 900,
    vx: 18 + (i % 5) * 9,
    vy: 14 + (i % 4) * 7,
    size: 1.5 + (i % 3) * 1.1,
    kind: i % 3
  }));
  const titleSparks = [];
  let titleTime = 0;
  let lastTitleCycle = 0;

  function spawnTitleSparks(x, y, count, colA, colB) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 340;
      titleSparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 1.8 + Math.random() * 2.8,
        color: i % 2 === 0 ? colA : colB,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7
      });
    }
  }

  function renderTitleDuel(dt) {
    if (!tctx || !titleCanvas) return;
    if (titleCanvas.width !== width || titleCanvas.height !== height) {
      titleCanvas.width = width;
      titleCanvas.height = height;
    }
    titleTime += dt;
    const W = titleCanvas.width, H = titleCanvas.height;
    const cycle = titleTime % 6.8; // 6.8초 고밀도 시네마틱 결투 루프
    const isPortrait = H > W;
    const groundY = isPortrait ? H * 0.72 : H * 0.80;
    const charScale = isPortrait
      ? Math.max(0.68, Math.min(1.02, Math.max(W, H * 0.72) / 1060))
      : Math.max(0.56, Math.min(0.95, W / 1120));

    // 구간별 스파크 트리거
    const triggerAt = (t) => (lastTitleCycle < t && cycle >= t);
    if (triggerAt(1.65) || triggerAt(2.05) || triggerAt(2.45)) {
      spawnTitleSparks(W * 0.5, groundY - 58 * charScale, 16, '#38bdf8', '#ff4d4d');
    }
    if (triggerAt(2.90) || triggerAt(3.35)) {
      spawnTitleSparks(W * 0.5, groundY - H * 0.14, 22, '#74c0fc', '#fde047');
    }
    if (triggerAt(3.95)) {
      spawnTitleSparks(W * 0.5, groundY - H * 0.18, 42, '#fde047', '#ff6b6b');
    }
    if (triggerAt(5.30)) {
      spawnTitleSparks(W * 0.23, groundY, 14, '#74c0fc', '#dee2e6');
      spawnTitleSparks(W * 0.77, groundY, 14, '#ff6b6b', '#dee2e6');
    }
    lastTitleCycle = cycle;

    // 카메라 쉐이크 & 역동적 줌
    let camShakeX = 0, camShakeY = 0, camZoom = 1.0;
    if ((cycle >= 2.85 && cycle < 3.10) || (cycle >= 3.30 && cycle < 3.55)) {
      camShakeX = (Math.random() - 0.5) * 9;
      camShakeY = (Math.random() - 0.5) * 9;
    } else if (cycle >= 3.95 && cycle < 4.55) {
      const mag = (1 - (cycle - 3.95) / 0.60) * 16;
      camShakeX = (Math.random() - 0.5) * mag * 2;
      camShakeY = (Math.random() - 0.5) * mag * 2;
      camZoom = 1 + (1 - (cycle - 3.95) / 0.60) * 0.045;
    }

    tctx.save();
    tctx.fillStyle = '#070a12';
    tctx.fillRect(0, 0, W, H);
    tctx.translate(W * 0.5 + camShakeX, H * 0.5 + camShakeY);
    tctx.scale(camZoom, camZoom);
    tctx.translate(-W * 0.5, -H * 0.5);

    // 1. 무협 산수화 배경 (은은한 호흡 패럴랙스)
    if (titleBgImg.complete && titleBgImg.naturalWidth > 0) {
      const imgAspect = titleBgImg.naturalWidth / titleBgImg.naturalHeight;
      const viewAspect = W / H;
      let dw, dh;
      if (viewAspect > imgAspect) { dw = W * 1.08; dh = dw / imgAspect; }
      else { dh = H * 1.08; dw = dh * imgAspect; }
      const swayX = Math.sin(titleTime * 0.45) * 14;
      const swayY = Math.cos(titleTime * 0.30) * 7;
      tctx.drawImage(titleBgImg, (W - dw) * 0.5 + swayX, (H - dh) * 0.5 + swayY, dw, dh);
    }

    // 2. 흐르는 운무(안개) 레이어
    tctx.save();
    for (let m = 0; m < 5; m++) {
      const mx = ((titleTime * (28 + m * 10) + m * 380) % (W + 480)) - 240;
      const my = H * (0.56 + m * 0.075);
      tctx.fillStyle = m % 2 === 0 ? 'rgba(148, 175, 205, 0.07)' : 'rgba(220, 190, 145, 0.045)';
      tctx.beginPath(); tctx.ellipse(mx, my, 250, 40, 0, 0, Math.PI * 2); tctx.fill();
    }
    tctx.restore();

    // 3. 정파 맹주 (좌) vs 천마신교 교주 (우) 고템포 결투 안무
    let lx = W * 0.21, ly = groundY, rx = W * 0.79, ry = groundY;
    let lAnim = 'idle', rAnim = 'idle';

    if (cycle < 1.1) {
      // 기세 해방 대치
      ly = groundY + Math.sin(titleTime * 4) * 2.5;
      ry = groundY + Math.cos(titleTime * 4) * 2.5;
    } else if (cycle < 2.6) {
      // 연환 검기 vs 혈룡 마기 난사
      lAnim = 'slash'; rAnim = 'slash';
      lx = W * 0.23 + Math.sin(cycle * 14) * 5;
      rx = W * 0.77 - Math.sin(cycle * 14) * 5;
    } else if (cycle < 3.95) {
      // 초고속 경공 도약 & 공중 3연타 교차 격돌!
      const p = (cycle - 2.6) / 1.35;
      const arcH = Math.sin(p * Math.PI) * (H * 0.20);
      const oscillate = Math.sin(p * Math.PI * 3) * 0.06;
      lx = W * (0.23 + p * 0.22 + oscillate);
      rx = W * (0.77 - p * 0.22 - oscillate);
      ly = groundY - arcH;
      ry = groundY - arcH - Math.cos(p * Math.PI * 2) * 14;
      lAnim = p > 0.25 ? 'slash' : 'walk';
      rAnim = p > 0.25 ? 'slash' : 'walk';
    } else if (cycle < 5.3) {
      // 궁극 대충돌 후 고속 반동 착지 슬라이드
      const p = (cycle - 3.95) / 1.35;
      const ease = 1 - Math.pow(1 - p, 2.2);
      lx = W * (0.45 - ease * 0.24);
      rx = W * (0.55 + ease * 0.24);
      const airDrop = Math.max(0, 1 - p * 1.15);
      ly = groundY - Math.sin(airDrop * Math.PI * 0.5) * (H * 0.14);
      ry = groundY - Math.sin(airDrop * Math.PI * 0.5) * (H * 0.14);
      lAnim = p < 0.3 ? 'slam' : (p < 0.85 ? 'walk' : 'idle');
      rAnim = p < 0.3 ? 'slam' : (p < 0.85 ? 'walk' : 'idle');
    } else {
      ly = groundY + Math.sin(titleTime * 4) * 2.5;
      ry = groundY + Math.cos(titleTime * 4) * 2.5;
    }

    // 바닥 진기 영진 & 기세 파동
    const jpDom = spriteAssets.loaded && spriteAssets.vfx ? spriteAssets.vfx.domain_jp_taegeuk : null;
    const cmDom = spriteAssets.loaded && spriteAssets.vfx ? spriteAssets.vfx.domain_cm_hyulryong : null;
    if (jpDom) {
      tctx.save(); tctx.translate(lx, groundY + 6); tctx.scale(1, 0.42); tctx.rotate(titleTime * 1.2);
      tctx.globalAlpha = cycle < 1.1 ? 0.52 : 0.36;
      const r = 148 * charScale;
      tctx.drawImage(jpDom, -r, -r, r * 2, r * 2);
      tctx.restore();
    }
    if (cmDom) {
      tctx.save(); tctx.translate(rx, groundY + 6); tctx.scale(1, 0.42); tctx.rotate(-titleTime * 1.3);
      tctx.globalAlpha = cycle < 1.1 ? 0.55 : 0.38;
      const r = 152 * charScale;
      tctx.drawImage(cmDom, -r, -r, r * 2, r * 2);
      tctx.restore();
    }

    // 다중 경공 잔상 (도약·반동 구간)
    if (cycle >= 2.6 && cycle < 5.1) {
      for (let t = 1; t <= 4; t++) {
        const alpha = 0.26 - t * 0.05;
        const dirL = cycle < 3.95 ? -1 : 1;
        tctx.save();
        tctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
        tctx.beginPath(); tctx.ellipse(lx + dirL * t * 18 * charScale, ly - 38 * charScale + t * 4, 15 * charScale, 30 * charScale, 0, 0, Math.PI * 2); tctx.fill();
        tctx.fillStyle = `rgba(255, 77, 77, ${alpha})`;
        tctx.beginPath(); tctx.ellipse(rx - dirL * t * 18 * charScale, ry - 38 * charScale + t * 4, 15 * charScale, 30 * charScale, 0, 0, Math.PI * 2); tctx.fill();
        tctx.restore();
      }
    }

    // 3연환 원거리 검기 vs 천마검강 투사체 (1.1s ~ 2.6s)
    const jpSlash = spriteAssets.loaded && spriteAssets.vfx ? spriteAssets.vfx.slash_jp_taegeuk : null;
    const cmSlash = spriteAssets.loaded && spriteAssets.vfx ? spriteAssets.vfx.slash_cm_hyulryong : null;
    if (cycle >= 1.1 && cycle < 2.6) {
      for (let wv = 0; wv < 3; wv++) {
        const startT = 1.1 + wv * 0.40;
        if (cycle < startT || cycle > startT + 0.65) continue;
        const p = (cycle - startT) / 0.65;
        const jpWaveX = W * (0.25 + p * 0.25);
        const cmWaveX = W * (0.75 - p * 0.25);
        const yOff = (wv - 1) * 14 * charScale;
        if (jpSlash) {
          tctx.save(); tctx.translate(jpWaveX, groundY - 52 * charScale + yOff); tctx.globalAlpha = 0.95;
          const sz = 128 * charScale;
          tctx.drawImage(jpSlash, -sz * 0.5, -sz * 0.5, sz, sz);
          tctx.restore();
        }
        if (cmSlash) {
          tctx.save(); tctx.translate(cmWaveX, groundY - 52 * charScale - yOff); tctx.scale(-1, 1); tctx.globalAlpha = 0.95;
          const sz = 132 * charScale;
          tctx.drawImage(cmSlash, -sz * 0.5, -sz * 0.5, sz, sz);
          tctx.restore();
        }
        if (p > 0.72) {
          const spP = (p - 0.72) / 0.28;
          tctx.save(); tctx.translate(W * 0.5, groundY - 52 * charScale);
          tctx.strokeStyle = '#fde047'; tctx.globalAlpha = 1 - spP; tctx.lineWidth = 3.5;
          tctx.beginPath(); tctx.arc(0, 0, (24 + spP * 110) * charScale, 0, Math.PI * 2); tctx.stroke();
          tctx.restore();
        }
      }
    }

    // 두 고수 스프라이트 렌더링
    const drawDuelMaster = (packKey, x, y, facingLeft, anim, tintAura) => {
      const pack = spriteAssets.loaded ? spriteAssets[packKey] : null;
      const frames = pack && (pack[anim] && pack[anim].length > 0 ? pack[anim] : pack.idle);
      if (frames && frames.length > 0) {
        const fIdx = Math.floor((titleTime * (anim === 'idle' ? 3 : 11)) % frames.length);
        const img = frames[fIdx] || frames[0];
        if (img && img.width > 0) {
          const dw = img.width * 0.62 * charScale;
          const dh = img.height * 0.62 * charScale;
          tctx.save();
          tctx.translate(x, y);
          if (facingLeft) tctx.scale(-1, 1);
          tctx.drawImage(img, -dw * 0.5, -dh * 0.94, dw, dh);
          tctx.restore();
          return;
        }
      }
      tctx.save();
      tctx.fillStyle = tintAura;
      tctx.beginPath(); tctx.ellipse(x, y - 38 * charScale, 20 * charScale, 38 * charScale, 0, 0, Math.PI * 2); tctx.fill();
      tctx.restore();
    };

    // 정파 맹주 어검 4자루 호위
    const jpSword = spriteAssets.loaded && spriteAssets.weapons ? spriteAssets.weapons.sword_awakened : null;
    if (jpSword) {
      for (let i = 0; i < 4; i++) {
        const a = titleTime * 3.2 + (i * Math.PI * 2) / 4;
        tctx.save();
        tctx.translate(lx + Math.cos(a) * 44 * charScale, ly - 56 * charScale + Math.sin(a) * 14 * charScale);
        tctx.rotate(Math.PI * 0.25 + Math.sin(a) * 0.25);
        tctx.globalAlpha = 0.9;
        tctx.drawImage(jpSword, -15 * charScale, -15 * charScale, 30 * charScale, 30 * charScale);
        tctx.restore();
      }
    }

    drawDuelMaster('hero_jeongpa_high', lx, ly, false, lAnim, '#38bdf8');
    drawDuelMaster('hero_blade_cheonma', rx, ry, true, rAnim, '#ff4d4d');

    // 공중 연타 참격 이펙트 (2.8s ~ 3.9s)
    if (cycle >= 2.85 && cycle < 3.90) {
      const clashBeat = ((cycle - 2.85) * 2.4) % 1;
      const cx = W * 0.5 + Math.sin(cycle * 9) * 28, cy = groundY - H * 0.16;
      tctx.save();
      tctx.translate(cx, cy);
      tctx.globalAlpha = (1 - clashBeat) * 0.95;
      tctx.strokeStyle = clashBeat < 0.5 ? '#38bdf8' : '#ff4d4d';
      tctx.lineWidth = 4.5 * (1 - clashBeat * 0.5);
      tctx.beginPath(); tctx.arc(0, 0, (45 + clashBeat * 130) * charScale, cycle * 4, cycle * 4 + Math.PI * 1.2); tctx.stroke();
      tctx.restore();
    }

    // 궁극 천지파열 대충돌 폭발 이펙트 (3.95s ~ 5.0s)
    if (cycle >= 3.95 && cycle < 5.0) {
      const cp = (cycle - 3.95) / 1.05;
      const cx = W * 0.5, cy = groundY - H * 0.18;
      const jpSlam = spriteAssets.loaded && spriteAssets.vfx ? spriteAssets.vfx.slam_jp_taegeuk : null;
      const cmSlam = spriteAssets.loaded && spriteAssets.vfx ? spriteAssets.vfx.slam_cm_hyulryong : null;

      tctx.save();
      tctx.translate(cx, cy);
      tctx.globalAlpha = Math.max(0, 1 - cp);

      // 방사형 검강 섬광 광선
      for (let r = 0; r < 10; r++) {
        const ang = (r * Math.PI) / 5 + cp * 0.4;
        const len = (90 + cp * 260) * charScale;
        tctx.strokeStyle = r % 2 === 0 ? '#a5f3fc' : '#fca5a5';
        tctx.lineWidth = (1 - cp) * 3.5;
        tctx.beginPath();
        tctx.moveTo(Math.cos(ang) * 20, Math.sin(ang) * 20);
        tctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
        tctx.stroke();
      }

      if (jpSlam) {
        tctx.save(); tctx.rotate(cp * 1.4);
        const s1 = (170 + cp * 220) * charScale;
        tctx.drawImage(jpSlam, -s1 * 0.5, -s1 * 0.5, s1, s1);
        tctx.restore();
      }
      if (cmSlam) {
        tctx.save(); tctx.rotate(-cp * 1.6);
        const s2 = (180 + cp * 230) * charScale;
        tctx.drawImage(cmSlam, -s2 * 0.5, -s2 * 0.5, s2, s2);
        tctx.restore();
      }
      tctx.strokeStyle = '#fde047';
      tctx.lineWidth = (1 - cp) * 7;
      tctx.beginPath(); tctx.arc(0, 0, (45 + cp * 280) * charScale, 0, Math.PI * 2); tctx.stroke();
      tctx.strokeStyle = '#38bdf8';
      tctx.lineWidth = (1 - cp) * 5;
      tctx.beginPath(); tctx.arc(0, 0, (28 + cp * 210) * charScale, 0, Math.PI * 2); tctx.stroke();
      tctx.strokeStyle = '#ff4d4d';
      tctx.lineWidth = (1 - cp) * 4;
      tctx.beginPath(); tctx.arc(0, 0, (18 + cp * 150) * charScale, 0, Math.PI * 2); tctx.stroke();
      tctx.restore();

      if (cp < 0.16) {
        tctx.fillStyle = `rgba(255, 250, 225, ${(0.16 - cp) * 1.5})`;
        tctx.fillRect(0, 0, W, H);
      }
    }

    // 4. 격돌 불꽃 스파크 분수
    for (let i = titleSparks.length - 1; i >= 0; i--) {
      const spk = titleSparks[i];
      spk.x += spk.vx * dt;
      spk.y += spk.vy * dt;
      spk.vy += 420 * dt;
      spk.life -= dt;
      if (spk.life <= 0) { titleSparks.splice(i, 1); continue; }
      tctx.globalAlpha = Math.max(0, spk.life / spk.maxLife);
      tctx.fillStyle = spk.color;
      tctx.beginPath(); tctx.arc(spk.x, spk.y, spk.size, 0, Math.PI * 2); tctx.fill();
    }
    tctx.globalAlpha = 1;

    // 5. 흩날리는 매화잎·화염 불티 파티클
    for (const m of titleMotes) {
      m.x = (m.x + m.vx * dt) % (W + 40);
      m.y = (m.y + m.vy * dt) % (H + 40);
      tctx.fillStyle = m.kind === 0 ? 'rgba(255, 168, 200, 0.55)' : (m.kind === 1 ? 'rgba(116, 192, 252, 0.5)' : 'rgba(255, 146, 43, 0.5)');
      tctx.beginPath(); tctx.arc(m.x, m.y, m.size, 0, Math.PI * 2); tctx.fill();
    }

    tctx.restore();
  }

  const _isMobilePerf = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  let lastTime = performance.now();
  function loop(now) {
    const elapsed = now - lastTime;
    if (_isMobilePerf && elapsed < 12) {
      requestAnimationFrame(loop);
      return;
    }
    const dt = Math.min(0.05, elapsed / 1000);
    lastTime = now;
    if (!state.started) {
      renderTitleDuel(dt);
    } else {
      update(dt);
      render();
    }
    requestAnimationFrame(loop);
  }
  // 정사대전 4·5단계 연동 브리지 (돌파전·전리품·전공 이월·전쟁 선포 재료)
  window.__mumuBridge = {
    getPlayerState() {
      if (!player.warMats) player.warMats = { scrolls: 0, seals: 0, bloodJade: 0 };
      return {
        started: !!state.started,
        factionKey: (state.faction && state.faction.key) || 'JEONGPA',
        realmIdx: player.realmIdx || 0,
        realmName: (state.faction && state.faction.realms && state.faction.realms[player.realmIdx || 0]) || '삼류',
        exp: player.exp || 0,
        nextExp: player.nextExp || getNextRealmExp(player.realmIdx || 0),
        canBreakthrough: !!player.canBreakthrough,
        carryMerit: player.jeongsaCarryMerit || 0,
        silver: player.silver || 0,
        stones: player.stones || 0,
        warMats: { scrolls: player.warMats.scrolls || 0, seals: player.warMats.seals || 0, bloodJade: player.warMats.bloodJade || 0 },
        jeongsaCooldownUntil: player.jeongsaCooldownUntil || 0
      };
    },
    consumeJeongsaMaterials(gradeKey) {
      const grades = (CONFIG.JEONGSA && CONFIG.JEONGSA.WAR_GRADES) || {};
      const g = grades[gradeKey];
      if (!g) return { ok: false, reason: '알 수 없는 등급' };
      if ((player.realmIdx || 0) < g.minRealm) return { ok: false, reason: `${g.minRealmLabel} 경지 이상 필요` };
      const now = Date.now();
      if ((player.jeongsaCooldownUntil || 0) > now) {
        const rem = Math.ceil((player.jeongsaCooldownUntil - now) / 1000);
        return { ok: false, reason: `재선포 대기 ${Math.floor(rem / 60)}분 ${rem % 60}초` };
      }
      if (!player.warMats) player.warMats = { scrolls: 0, seals: 0, bloodJade: 0 };
      const c = g.cost || {};
      if ((player.warMats.scrolls || 0) < (c.scrolls || 0)) return { ok: false, reason: '전서 조각 부족' };
      if ((player.warMats.seals || 0) < (c.seals || 0)) return { ok: false, reason: '문파 인장 부족' };
      if ((player.stones || 0) < (c.stones || 0)) return { ok: false, reason: '강화석 부족' };
      if ((player.warMats.bloodJade || 0) < (c.bloodJade || 0)) return { ok: false, reason: '혈옥 부족' };
      player.warMats.scrolls -= (c.scrolls || 0);
      player.warMats.seals -= (c.seals || 0);
      player.stones = Math.max(0, (player.stones || 0) - (c.stones || 0));
      player.warMats.bloodJade -= (c.bloodJade || 0);
      const cdSec = (CONFIG.JEONGSA && CONFIG.JEONGSA.COOLDOWN_SEC) || 600;
      player.jeongsaCooldownUntil = now + cdSec * 1000;
      if (typeof saveGame === 'function') saveGame(false);
      return { ok: true, grade: g };
    },
    applyJeongsaReward(res) {
      if (!res) return { ok: false };
      const merit = Math.max(0, Math.round(res.merit || 0));
      const expGain = Math.max(0, Math.round(res.expGain || 0));
      const silverGain = Math.max(0, Math.round(res.silverGain || 0));
      const stoneGain = Math.max(0, Math.round(res.stoneGain || 0));
      const lootCount = Math.max(0, Math.min(3, Math.round(res.lootCount || 0)));
      const lootMinRar = Math.max(1, Math.min(4, Math.round(res.lootMinRar || 2)));
      let breakthroughDone = false;
      let retryMeritSaved = 0;
      const itemsAdded = [];

      player.silver = (player.silver || 0) + silverGain;
      player.stones = (player.stones || 0) + stoneGain;
      if (!Array.isArray(player.inventory)) player.inventory = [];
      if (typeof generateLootItem === 'function') {
        if (res.warRewardMinRar && player.inventory.length < 24) {
          const wItem = generateLootItem(Math.min(5, Math.max(res.warRewardMinRar, player.realmIdx + 1)), true, {
            minRar: res.warRewardMinRar,
            slot: res.preferredSlot || null
          });
          if (wItem) { player.inventory.push(wItem); itemsAdded.push(wItem.name || '선포 보상 장비'); }
        }
        for (let i = 0; i < lootCount; i++) {
          const item = generateLootItem(Math.min(5, Math.max(lootMinRar, player.realmIdx + 1)), lootMinRar >= 3, { minRar: lootMinRar });
          if (item && player.inventory.length < 24) {
            player.inventory.push(item);
            itemsAdded.push(item.name || '장비');
          }
        }
      }

      if (res.mode === 'BREAKTHROUGH' && player.realmIdx < 7) {
        if (merit >= 100) {
          player.jeongsaCarryMerit = 0;
          player.canBreakthrough = true;
          triggerBreakthrough();
          breakthroughDone = true;
        } else {
          retryMeritSaved = Math.floor(merit / 2);
          player.jeongsaCarryMerit = retryMeritSaved;
          player.canBreakthrough = false;
          player.exp = Math.floor((player.nextExp || getNextRealmExp(player.realmIdx)) * 0.80);
          const btBtn = document.getElementById('btnBreakthrough');
          if (btBtn) btBtn.style.display = 'none';
          spawnFloatingText(player.x, player.y - 38, `전공 부족 (${merit}/100) · 절반(${retryMeritSaved}) 이월`, '#ffa94d', 16);
        }
      } else if (player.realmIdx < 7) {
        player.exp = (player.exp || 0) + expGain;
        if (player.exp >= player.nextExp && !player.canBreakthrough) {
          player.canBreakthrough = true;
          const btBtn = document.getElementById('btnBreakthrough');
          if (btBtn) btBtn.style.display = 'block';
          spawnFloatingText(player.x, player.y - 42, '⚡ 내공 충만! 경지 돌파전 개방!', '#ffd43b', 18);
        }
      }

      if (typeof updateHUD === 'function') updateHUD(true);
      if (state.invOpen && typeof renderInventoryUI === 'function') renderInventoryUI();
      if (typeof saveGame === 'function') saveGame(false);
      return { ok: true, breakthroughDone, retryMeritSaved, itemsAdded };
    },
    getContentData() {
      return {
        codex: player.codex || null,
        bounty: player.bounty || null,
        daily: player.daily || null,
        sectRep: player.sectRep || 0,
        claimedRanks: player.claimedRanks || null,
        towerBest: player.towerBest || 0
      };
    },
    syncContentData(data) {
      if (!data) return;
      if (data.codex) player.codex = data.codex;
      if (data.bounty) player.bounty = data.bounty;
      if (data.daily) player.daily = data.daily;
      if (typeof data.sectRep === 'number') player.sectRep = data.sectRep;
      if (data.claimedRanks) player.claimedRanks = data.claimedRanks;
      if (typeof data.towerBest === 'number') player.towerBest = data.towerBest;
    },
    grantContentReward(rw) {
      if (!rw) return;
      if (!player.warMats) player.warMats = { scrolls: 0, seals: 0, bloodJade: 0 };
      if (rw.silver) player.silver = Math.max(0, (player.silver || 0) + rw.silver);
      if (rw.stones) player.stones = Math.max(0, (player.stones || 0) + rw.stones);
      if (rw.potions) player.potions = Math.min(9, (player.potions || 0) + rw.potions);
      if (rw.scrolls) player.warMats.scrolls = (player.warMats.scrolls || 0) + rw.scrolls;
      if (rw.seals) player.warMats.seals = (player.warMats.seals || 0) + rw.seals;
      if (rw.bloodJade) player.warMats.bloodJade = (player.warMats.bloodJade || 0) + rw.bloodJade;
      if (typeof recalcPlayerMaxHp === 'function') recalcPlayerMaxHp();
      if (typeof updateHUD === 'function') updateHUD(true);
      if (typeof saveGame === 'function') saveGame(false);
      if (state.started) spawnFloatingText(player.x, player.y - 44, '🎁 보상 수령 완료!', '#ffd43b', 16);
    }
  };

  // QA 마스터 계정 (설정 창 토글 또는 window.MuQA 콘솔 호출)
  window.MuQA = {
    enabled: false,
    toggle(on) {
      this.enabled = !!on;
      const chk = document.getElementById('optQaMaster');
      const pnl = document.getElementById('qaMasterPanel');
      if (chk) chk.checked = this.enabled;
      if (pnl) pnl.style.display = this.enabled ? 'flex' : 'none';
      return this.enabled;
    },
    nextRealm() {
      if (!this.enabled) this.toggle(true);
      if (player.realmIdx >= 7) {
        if (state.started) spawnFloatingText(player.x, player.y - 44, '이미 최고 경지(생사경)입니다.', '#ffd43b', 16);
        return { ok: false, realmIdx: player.realmIdx };
      }
      player.realmIdx += 1;
      player.exp = 0;
      player.nextExp = getNextRealmExp(player.realmIdx);
      player.canBreakthrough = false;
      if (player.realmIdx >= 7) player.awakened = true;
      recalcPlayerMaxHp();
      player.hp = player.maxHp;
      player.stamina = player.maxStamina;
      const btBtn = document.getElementById('btnBreakthrough');
      if (btBtn) btBtn.style.display = 'none';
      const rName = (state.faction && state.faction.realms && state.faction.realms[player.realmIdx]) || '';
      if (state.started) spawnFloatingText(player.x, player.y - 44, `⚡ [QA] ${rName} 돌파!`, '#ffd43b', 18);
      if (typeof updateHUD === 'function') updateHUD(true);
      if (typeof saveGame === 'function') saveGame(false);
      return { ok: true, realmIdx: player.realmIdx };
    },
    equipBestAll() {
      if (!this.enabled) this.toggle(true);
      const slots = ['WEAPON', 'ARMOR', 'RELIC', 'HEADBAND', 'BRACELET', 'RING', 'BOOTS'];
      for (const slot of slots) {
        const item = generateLootItem(Math.min(5, Math.max(4, (player.realmIdx || 0) + 1)), true, { minRar: 4, slot });
        if (item) {
          item.reqRealm = Math.min(item.reqRealm || 0, player.realmIdx || 0);
          player.equipped[slot] = item;
        }
      }
      player.silver = Math.max(player.silver || 0, 50000);
      player.stones = Math.max(player.stones || 0, 200);
      player.potions = 9;
      if (!player.warMats) player.warMats = { scrolls: 0, seals: 0, bloodJade: 0 };
      player.warMats.scrolls = Math.max(player.warMats.scrolls || 0, 80);
      player.warMats.seals = Math.max(player.warMats.seals || 0, 20);
      player.warMats.bloodJade = Math.max(player.warMats.bloodJade || 0, 5);
      recalcPlayerMaxHp();
      player.hp = player.maxHp;
      player.stamina = player.maxStamina;
      if (state.invOpen && typeof renderInventoryUI === 'function') renderInventoryUI();
      if (typeof updateHUD === 'function') updateHUD(true);
      if (typeof saveGame === 'function') saveGame(false);
      if (state.started) spawnFloatingText(player.x, player.y - 48, '👑 [QA] 전 슬롯 절세 장비 장착 완료!', '#ffd43b', 18);
      return { ok: true, equipped: Object.keys(player.equipped).filter(k => !!player.equipped[k]) };
    }
  };
  const qaChk = document.getElementById('optQaMaster');
  if (qaChk) qaChk.addEventListener('change', () => window.MuQA.toggle(qaChk.checked));
  const qaBtnRealm = document.getElementById('btnQaNextRealm');
  if (qaBtnRealm) qaBtnRealm.addEventListener('click', () => window.MuQA.nextRealm());
  const qaBtnBest = document.getElementById('btnQaBestEquip');
  if (qaBtnBest) qaBtnBest.addEventListener('click', () => window.MuQA.equipBestAll());

  // 좌측 상단 임무 접기/펼치기 + 우측 상단 미니맵 수동 토글 (이동 시 자동 닫힘 없음)
  const hudQuestBox = document.getElementById('questBox');
  const questHeaderToggle = document.getElementById('questHeaderToggle');
  const btnQuestFold = document.getElementById('btnQuestFold');
  const hudMinimapBox = document.getElementById('minimapBox');
  const btnToggleQuest = document.getElementById('btnToggleQuest');
  const btnToggleMap = document.getElementById('btnToggleMap');
  const btnMapClose = document.getElementById('btnMapClose');
  function syncQuestFoldUI() {
    if (!hudQuestBox) return;
    const isCollapsed = hudQuestBox.classList.contains('quest-collapsed');
    if (btnQuestFold) btnQuestFold.textContent = isCollapsed ? '▸' : '▾';
    if (btnToggleQuest) btnToggleQuest.classList.toggle('hud-tab-on', !isCollapsed);
  }
  function toggleQuestFold() {
    if (!hudQuestBox) return;
    hudQuestBox.classList.toggle('quest-collapsed');
    syncQuestFoldUI();
  }
  function setMinimapOpen(open) {
    if (!hudMinimapBox) return;
    hudMinimapBox.classList.toggle('hud-pop-open', !!open);
    if (btnToggleMap) btnToggleMap.classList.toggle('hud-tab-on', !!open);
    if (open && typeof drawMinimap === 'function') drawMinimap();
  }
  if (questHeaderToggle) questHeaderToggle.addEventListener('click', (ev) => { ev.stopPropagation(); toggleQuestFold(); });
  if (btnToggleQuest) btnToggleQuest.addEventListener('click', (ev) => { ev.stopPropagation(); toggleQuestFold(); });
  if (btnToggleMap) btnToggleMap.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const isOpen = hudMinimapBox && hudMinimapBox.classList.contains('hud-pop-open');
    setMinimapOpen(!isOpen);
  });
  if (btnMapClose) btnMapClose.addEventListener('click', (ev) => { ev.stopPropagation(); setMinimapOpen(false); });
  syncQuestFoldUI();

  loadSettings();
  refreshContinueBanner();
  requestAnimationFrame(loop);
})();
