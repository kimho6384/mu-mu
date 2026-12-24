/* 정사대전 2단계 전투 시험판 (문파당 8명 · 총 24명 · 독립 캔버스 오버레이) */
(() => {
  'use strict';

  const FACTION_META = {
    JEONGPA: { key: 'JEONGPA', name: '정파·무림맹', short: '정파', color: '#4dabf7', ring: 'rgba(77,171,247,0.72)', spriteKey: 'hero8' },
    SAPA:    { key: 'SAPA',    name: '사파·흑호채', short: '사파', color: '#51cf66', ring: 'rgba(81,207,102,0.72)', spriteKey: 'hero8_sapa' },
    CHEONMA: { key: 'CHEONMA', name: '천마신교',   short: '마교', color: '#ff6b6b', ring: 'rgba(255,107,107,0.75)', spriteKey: 'hero8_cm' }
  };
  const FACTION_ORDER = ['JEONGPA', 'SAPA', 'CHEONMA'];

  const jsState = {
    active: false,
    rafId: 0,
    lastTs: 0,
    elapsed: 0,
    playerFaction: 'JEONGPA',
    order: 'FREE', // FREE | HOLD | FOCUS | FORMATION
    arenaRadius: 920,
    minRadius: 240,
    perFaction: 24,
    frameTick: 0,
    noCombatSec: 0,
    units: [],
    slashes: [],
    floats: [],
    focusTarget: null,
    playerUnit: null,
    merit: 20,
    mode: 'FREE',
    warGrade: null,
    preferredSlot: 'WEAPON',
    initialOrder: 'FREE',
    defeatedNames: {},
    masterKills: 0,
    bossKills: 0,
    expEarned: 0,
    rewardsClaimed: false,
    surviveTick: 0,
    winner: null,
    oneHitKills: 0,
    autoBattle: true,
    waves: [],
    effects: [],
    telegraphs: [],
    particles: [],
    afterimages: [],
    shakeAmp: 0,
    shakeTime: 0,
    hitstop: 0,
    playerCombo: 0,
    keys: {},
    touchActive: false,
    touchId: null,
    touchStartX: 0,
    touchStartY: 0,
    touchDx: 0,
    touchDy: 0,
    sprites: {},
    floorImg: null,
    spritesLoaded: false
  };

  let overlayEl, canvas, ctx, hudCountsEl, hudTimerEl, hudMeritEl, resultEl;

  function loadAssets() {
    if (jsState.spritesLoaded) return;
    jsState.spritesLoaded = true;
    fetch('assets/sprites/manifest.json').then(r => r.json()).then(m => {
      const anchors = m.hero8Anchors || {};
      const floorSrc = (m.tiles && m.tiles.ARENA_FLOOR) || (m.sanctum && m.sanctum.ARENA_FLOOR) || null;
      if (floorSrc) {
        const fi = new Image();
        fi.src = floorSrc;
        fi.onload = () => {
          jsState.floorImg = fi;
          if (ctx) {
            const pat = ctx.createPattern(fi, 'repeat');
            if (pat) jsState.floorPattern = pat;
          }
        };
      }
      const bannerSrc = m.props && m.props.BANNER_ARENA ? m.props.BANNER_ARENA : null;
      if (bannerSrc) {
        const bi = new Image();
        bi.src = bannerSrc;
        bi.onload = () => { jsState.bannerImg = bi; };
      }
      for (const fk of FACTION_ORDER) {
        const sk = FACTION_META[fk].spriteKey;
        const pack = m[sk];
        if (!pack) continue;
        jsState.sprites[fk] = {};
        for (const [k, list] of Object.entries(pack)) {
          const arr = Array.isArray(list) ? list : [list];
          jsState.sprites[fk][k] = arr.map(src => {
            const img = new Image();
            img.src = src;
            if (anchors[src]) { img._ax = anchors[src][0]; img._ay = anchors[src][1]; }
            return img;
          });
        }
      }
    }).catch(() => {});
  }

  function buildUI() {
    if (overlayEl) return;
    overlayEl = document.createElement('div');
    overlayEl.id = 'jeongsaOverlay';
    overlayEl.style.cssText = 'position:fixed;inset:0;z-index:9900;display:none;background:#14120f;touch-action:none;user-select:none;font-family:"Noto Serif KR",system-ui,sans-serif;';
    overlayEl.innerHTML = `
      <canvas id="jeongsaCanvas" style="display:block;width:100%;height:100%;"></canvas>
      <div id="jsTopBar" style="position:fixed;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:7px 14px;background:rgba(16,13,10,0.9);border:1.5px solid #c9a66b;border-radius:8px;color:#f5e6c8;font-size:13px;font-weight:700;z-index:9910;white-space:nowrap;flex-wrap:wrap;justify-content:center;max-width:96vw;">
        <span id="jsTitleLbl" style="color:#ffd43b;">⚔ 정사대전 (72인)</span>
        <span id="jsCounts">정파 24 · 사파 24 · 마교 24</span>
        <span id="jsTimer" style="color:#a9e34b;">00:00</span>
        <span id="jsMerit" style="color:#74c0fc;">전공 20/100</span>
        <button id="jsBtnScale" class="js-ord-btn" style="padding:3px 8px;font-size:11px;">48인 전환</button>
      </div>
      <div id="jsOrderBar" style="position:fixed;bottom:14px;left:14px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:7px 10px;background:rgba(16,13,10,0.92);border:1.5px solid #8c7248;border-radius:8px;z-index:9910;max-width:58vw;">
        <button id="jsBtnAuto" class="js-ord-btn active">자동ON</button>
        <button data-order="HOLD" class="js-ord-btn">관망</button>
        <button data-order="FOCUS" class="js-ord-btn">합공</button>
        <button data-order="FORMATION" class="js-ord-btn">검진</button>
        <button id="jsBtnExit" class="js-ord-btn" style="background:#343a40;border-color:#adb5bd;">퇴장</button>
      </div>
      <div id="jsResultBox" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);display:none;min-width:280px;max-width:90vw;padding:20px 24px;background:rgba(18,15,11,0.96);border:2px solid #e5c687;border-radius:10px;color:#f5e6c8;text-align:center;z-index:9920;box-shadow:0 12px 36px rgba(0,0,0,0.75);"></div>
    `;
    const style = document.createElement('style');
    style.textContent = `
      .js-ord-btn { padding:7px 11px;border:1.5px solid #c9a66b;border-radius:6px;background:linear-gradient(180deg,#2f281f,#1a1610);color:#f3e4bd;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap; }
      .js-ord-btn small { font-size:10px;opacity:0.85;margin-left:2px; }
      .js-ord-btn.active { background:linear-gradient(180deg,#2b5c34,#17361d);border-color:#69db7c;color:#d3f9d8; }
      .js-entry-btn { margin-top:6px;width:100%;padding:7px 10px;border:1.5px solid #c9a66b;border-radius:5px;background:linear-gradient(180deg,#4a2a24,#2b1512);color:#ffe0b2;font-weight:800;font-size:12px;cursor:pointer;font-family:inherit; }
      .js-entry-btn:hover { border-color:#ffd43b;filter:brightness(1.1); }
    `;
    document.head.appendChild(style);
    document.body.appendChild(overlayEl);

    canvas = overlayEl.querySelector('#jeongsaCanvas');
    ctx = canvas.getContext('2d');
    hudCountsEl = overlayEl.querySelector('#jsCounts');
    hudTimerEl = overlayEl.querySelector('#jsTimer');
    hudMeritEl = overlayEl.querySelector('#jsMerit');
    resultEl = overlayEl.querySelector('#jsResultBox');

    overlayEl.querySelector('#jsBtnAuto').addEventListener('click', () => {
      jsState.autoBattle = !jsState.autoBattle;
      syncOrderButtons();
      if (jsState.playerUnit) addFloat(jsState.playerUnit.x, jsState.playerUnit.y - 52, jsState.autoBattle ? '자동전투 ON' : '수동 조작', jsState.autoBattle ? '#69db7c' : '#adb5bd', 14);
    });
    overlayEl.querySelectorAll('[data-order]').forEach(btn => {
      btn.addEventListener('click', () => {
        jsState.order = btn.dataset.order;
        if (jsState.order === 'FOCUS') pickFocusTarget();
        syncOrderButtons();
        const label = jsState.order === 'HOLD' ? '🛡 관망 지시!' : (jsState.order === 'FOCUS' ? '🎯 합공 지정!' : '☯ 검진 집결!');
        if (jsState.playerUnit) addFloat(jsState.playerUnit.x, jsState.playerUnit.y - 52, label, '#ffe066', 15);
      });
    });
    overlayEl.querySelector('#jsBtnExit').addEventListener('click', stopJeongsaTrial);
    const scaleBtn = overlayEl.querySelector('#jsBtnScale');
    if (scaleBtn) {
      scaleBtn.addEventListener('click', () => {
        jsState.perFaction = jsState.perFaction === 24 ? 16 : 24;
        startJeongsaTrial(jsState.playerFaction);
      });
    }

    canvas.addEventListener('touchstart', e => {
      if (e.touches.length === 0) return;
      const t = e.touches[0];
      jsState.touchActive = true;
      jsState.touchId = t.identifier;
      jsState.touchStartX = t.clientX;
      jsState.touchStartY = t.clientY;
      jsState.touchDx = 0; jsState.touchDy = 0;
    }, { passive: true });
    canvas.addEventListener('touchmove', e => {
      if (!jsState.touchActive) return;
      for (const t of e.touches) {
        if (t.identifier === jsState.touchId) {
          const dx = t.clientX - jsState.touchStartX;
          const dy = t.clientY - jsState.touchStartY;
          const d = Math.hypot(dx, dy);
          if (d > 6) { jsState.touchDx = dx / Math.max(40, d); jsState.touchDy = dy / Math.max(40, d); }
        }
      }
    }, { passive: true });
    canvas.addEventListener('touchend', () => { jsState.touchActive = false; jsState.touchDx = 0; jsState.touchDy = 0; }, { passive: true });

    window.addEventListener('keydown', e => {
      if (!jsState.active) return;
      jsState.keys[e.code] = true;
      if (e.code === 'Space') { e.preventDefault(); performPlayerAttack(); }
      else if (e.code === 'KeyQ') castUnitSkill(jsState.playerUnit, 'Q');
      else if (e.code === 'KeyE') castUnitSkill(jsState.playerUnit, 'E');
      else if (e.code === 'KeyF') castUnitSkill(jsState.playerUnit, 'F');
      else if (e.code === 'KeyV') castUnitSkill(jsState.playerUnit, 'V');
      else if (e.code === 'KeyT') { jsState.autoBattle = !jsState.autoBattle; syncOrderButtons(); }
      else if (e.code === 'Escape') { stopJeongsaTrial(); }
    });
    window.addEventListener('keyup', e => { jsState.keys[e.code] = false; });
    window.addEventListener('resize', () => { if (jsState.active) resizeCanvas(); });
  }

  function resizeCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function syncOrderButtons() {
    const ab = overlayEl.querySelector('#jsBtnAuto');
    if (ab) {
      ab.classList.toggle('active', jsState.autoBattle);
      ab.textContent = jsState.autoBattle ? '자동ON' : '자동OFF';
    }
    overlayEl.querySelectorAll('[data-order]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.order === jsState.order);
    });
  }

  function addFloat(x, y, text, color, size = 13) {
    jsState.floats.push({ x, y, text, color, size, life: 0.75, maxLife: 0.75 });
  }

  function spawnSparks(x, y, color, count, speed = 180, baseAng = null, spread = Math.PI * 2) {
    if (!jsState.particles) jsState.particles = [];
    for (let i = 0; i < count; i++) {
      if (jsState.particles.length >= 140) jsState.particles.shift();
      const ang = baseAng === null ? Math.random() * Math.PI * 2 : baseAng + (Math.random() - 0.5) * spread;
      const spd = speed * (0.45 + Math.random() * 0.75);
      jsState.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: 2 + Math.random() * 2.8,
        color,
        life: 0.22 + Math.random() * 0.20,
        maxLife: 0.42
      });
    }
  }

  function triggerShake(amp, dur = 0.16) {
    // 전투 시 화면 흔들림 제거 (수동 이동·경공 회피 외에는 시점 고정)
    void amp; void dur;
  }

  function spawnAfterimage(x, y, faction, angle, tier, color) {
    if (!jsState.afterimages) jsState.afterimages = [];
    if (jsState.afterimages.length >= 32) jsState.afterimages.shift();
    jsState.afterimages.push({
      x, y, faction, angle,
      tier: tier || 0,
      color: color || '#74c0fc',
      life: 0.24, maxLife: 0.24
    });
  }

  function pickFocusTarget() {
    const candidates = jsState.units.filter(u => u.alive && u.faction !== jsState.playerFaction);
    candidates.sort((a, b) => b.tier - a.tier);
    jsState.focusTarget = candidates[0] || null;
  }

  function spawnUnits(playerFaction) {
    const cfg = (typeof CONFIG !== 'undefined' && CONFIG.JEONGSA) || { FULL_PER_FACTION: 24, ARENA_RADIUS: 920, NAMES: {} };
    const perFac = jsState.perFaction || cfg.FULL_PER_FACTION || 24;
    const baseAng = { JEONGPA: -Math.PI / 2, SAPA: Math.PI / 6, CHEONMA: Math.PI * 5 / 6 };
    jsState.units = [];
    jsState.slashes = [];
    jsState.floats = [];
    jsState.waves = [];
    jsState.effects = [];
    jsState.telegraphs = [];
    jsState.particles = [];
    jsState.afterimages = [];
    jsState.shakeAmp = 0;
    jsState.shakeTime = 0;
    jsState.hitstop = 0;
    jsState.playerCombo = 0;
    jsState.focusTarget = null;
    jsState.playerUnit = null;

    FACTION_ORDER.forEach(fk => {
      const names = (cfg.NAMES && cfg.NAMES[fk]) || ['무사'];
      const masterList = (cfg.MASTERS && cfg.MASTERS[fk]) || [];
      const ang = baseAng[fk];
      const cx = Math.cos(ang) * 560;
      const cy = Math.sin(ang) * 380;
      for (let i = 0; i < perFac; i++) {
        const isPlayer = (fk === playerFaction && i === 0);
        const mIdx = (fk === playerFaction) ? (i - 1) : i;
        const mInfo = (!isPlayer && mIdx >= 0 && mIdx < masterList.length) ? masterList[mIdx] : null;
        const ringIdx = Math.floor(i / 8);
        const slotInRing = i % 8;
        const spreadA = (slotInRing / 8) * Math.PI * 2 + ringIdx * 0.4;
        const sr = isPlayer ? 0 : (54 + ringIdx * 42);
        const tier = mInfo ? mInfo.tier : (i === perFac - 1 ? 2 : (i >= perFac - 5 ? 1 : 0));
        const maxHp = tier === 2 ? 1500 : (tier === 1 ? 980 : 680);
        const displayName = isPlayer ? '나(주인공)' : (mInfo ? mInfo.name : (names[i % names.length] + (i >= names.length ? `${i - names.length + 1}` : '')));
        const u = {
          id: `${fk}_${i}`,
          faction: fk,
          name: displayName,
          title: mInfo ? mInfo.title : '',
          skillName: mInfo ? mInfo.skill : '',
          realmLabel: mInfo ? mInfo.realm : '',
          style: mInfo ? mInfo.style : '',
          aura: mInfo ? (mInfo.aura || 0) : 0,
          isNamedMaster: !!mInfo,
          tier,
          isPlayer,
          role: mInfo && mInfo.style.includes('기습') ? 'FLANK' : (i % 3 === 0 ? 'CHARGE' : (i % 3 === 1 ? 'GUARD' : 'FLANK')),
          x: cx + Math.cos(spreadA) * sr,
          y: cy + Math.sin(spreadA) * sr * 0.72,
          vx: 0, vy: 0,
          angle: Math.atan2(-cy, -cx),
          hp: maxHp,
          maxHp,
          alive: true,
          atkCd: 0.5 + Math.random() * 0.7,
          cdQ: isPlayer ? 0 : (4.0 + Math.random() * 6.0),
          cdE: isPlayer ? 0 : (6.5 + Math.random() * 7.5),
          cdF: isPlayer ? 0 : (5.0 + Math.random() * 6.5),
          cdV: isPlayer ? 0 : (11.0 + Math.random() * 10.0),
          cdDash: 0,
          hitFlash: 0,
          stagger: 0,
          walkPhase: Math.random() * 6,
          attackedByPlayer: false
        };
        jsState.units.push(u);
        if (isPlayer) jsState.playerUnit = u;
        if (mInfo && window.MuContent && typeof window.MuContent.onMasterSeen === 'function') {
          window.MuContent.onMasterSeen(mInfo.name);
        }
        if (mInfo && fk !== playerFaction && jsState.defeatedNames[mInfo.name]) {
          addFloat(u.x, u.y - 68, `${mInfo.name}: "다시 만났구나!"`, FACTION_META[fk].color, 12);
        }
      }
    });
  }

  function applySafeDamage(attacker, target, isSkill) {
    if (!target.alive) return;
    if (target.invuln > 0) {
      if (target.isPlayer) {
        addFloat(target.x, target.y - 54, '✨ 회피!', '#a5d8ff', 15);
        spawnSparks(target.x, target.y - 24, '#e7f5ff', 8, 160);
        jsState.effects.push({ type: 'RING', x: target.x, y: target.y, maxR: 54, color: '#a5d8ff', life: 0.22, maxLife: 0.22 });
      }
      return;
    }
    const cfg = (typeof CONFIG !== 'undefined' && CONFIG.JEONGSA) || {};
    const maxNormal = cfg.MAX_NORMAL_DMG_PCT || 0.05;
    const maxSkill = cfg.MAX_SKILL_DMG_PCT || 0.12;
    const capPct = isSkill ? maxSkill : maxNormal;
    // 경지 차이에 따른 기본 피해 비율 (1~3% 일반, 최대 상한 엄격 준수)
    const diff = (attacker.tier || 0) - (target.tier || 0);
    const rawPct = isSkill ? Math.min(maxSkill, 0.065 + Math.max(0, diff) * 0.025) : Math.min(maxNormal, 0.014 + Math.max(0, diff) * 0.009 + (attacker.isPlayer ? 0.012 : 0));
    const dmg = Math.max(1, Math.min(Math.floor(target.maxHp * capPct), Math.round(target.maxHp * rawPct)));
    const wasFull = target.hp >= target.maxHp;
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.14;
    target.stagger = isSkill ? 0.18 : 0.08;
    if (attacker.isPlayer) { target.attackedByPlayer = true; jsState.noCombatSec = 0; }
    if (target.isPlayer) jsState.noCombatSec = 0;
    const ang = Math.atan2(target.y - attacker.y, target.x - attacker.x);
    if (!target.isPlayer) {
      target.vx += Math.cos(ang) * (isSkill ? 150 : 65);
      target.vy += Math.sin(ang) * (isSkill ? 150 : 65);
    }
    const spkColor = isSkill ? '#ffe066' : FACTION_META[attacker.faction].color;
    const midX = (attacker.x + target.x) * 0.5;
    const midY = (attacker.y + target.y) * 0.5 - 22;
    spawnSparks(midX, midY, spkColor, isSkill ? 12 : 6, isSkill ? 240 : 175, ang, 1.4);
    if (attacker.isPlayer || target.isPlayer) {
      addFloat(target.x, target.y - 42, `-${dmg}`, target.isPlayer ? '#ff8787' : '#ffe066', isSkill ? 16 : 13);
      if (attacker.isPlayer) jsState.hitstop = Math.max(jsState.hitstop || 0, isSkill ? 0.032 : 0.018);
    }
    if (target.hp <= 0) {
      target.alive = false;
      spawnSparks(target.x, target.y - 22, FACTION_META[target.faction].color, 18, 250);
      if (wasFull) jsState.oneHitKills += 1;
      if (target.attackedByPlayer) {
        const isHigh = target.tier > (jsState.playerUnit ? jsState.playerUnit.tier : 0);
        jsState.merit += isHigh ? 25 : 10;
        if (target.tier >= 2) {
          jsState.bossKills += 1;
          jsState.masterKills += 1;
          jsState.expEarned += 1800;
        } else if (target.tier === 1) {
          jsState.masterKills += 1;
          jsState.expEarned += 850;
        } else {
          jsState.expEarned += 220;
        }
      }
      if (target.isNamedMaster && target.attackedByPlayer) {
        jsState.defeatedNames[target.name] = true;
        if (window.MuContent && typeof window.MuContent.onMasterKilled === 'function') {
          window.MuContent.onMasterKilled(target.name);
        }
      }
      const dLabel = target.isNamedMaster && target.title ? `[${target.title}] ${target.name} 격파!` : `${target.name} 탈락`;
      addFloat(target.x, target.y - 54, dLabel, target.isNamedMaster ? '#ffd43b' : FACTION_META[target.faction].color, target.isNamedMaster ? 15 : 13);
      if (target.isPlayer && jsState.mode !== 'TOWER') {
        showResultOverlay(false, '탈락 — 전투 관전 중');
      }
    }
  }

  function performPlayerAttack() {
    const p = jsState.playerUnit;
    if (!p || !p.alive || p.atkCd > 0) return;
    const step = (jsState.playerCombo || 0) % 3;
    jsState.playerCombo = (step + 1) % 3;
    p.atkCd = step === 2 ? 0.42 : 0.30;
    const fm = FACTION_META[p.faction];
    const radius = step === 2 ? 68 : 54;
    const arc = step === 2 ? 1.25 : 0.88;
    const dirFlip = step === 1 ? -1 : 1;
    jsState.slashes.push({
      x: p.x, y: p.y - 22,
      ang: p.angle + (step === 1 ? -0.18 : 0.12),
      color: step === 2 ? '#ffe066' : fm.color,
      radius, arc, flip: dirFlip,
      life: step === 2 ? 0.24 : 0.18,
      maxLife: step === 2 ? 0.24 : 0.18,
      heavy: step === 2
    });
    spawnSparks(p.x + Math.cos(p.angle) * 32, p.y - 22 + Math.sin(p.angle) * 20, step === 2 ? '#ffe066' : '#ffffff', step === 2 ? 7 : 4, 150, p.angle, 1.1);
    for (const u of jsState.units) {
      if (!u.alive || u.faction === p.faction) continue;
      const d = Math.hypot(u.x - p.x, u.y - p.y);
      if (d <= (step === 2 ? 132 : 118)) {
        applySafeDamage(p, u, step === 2);
      }
    }
  }

  function performPlayerDash() {
    const p = jsState.playerUnit;
    if (!p || !p.alive || p.cdDash > 0) return;
    p.cdDash = 0.75;
    p.invuln = 0.32;
    const ang = p.angle || 0;
    const ox = p.x, oy = p.y;
    for (let i = 0; i < 4; i++) {
      spawnAfterimage(ox + Math.cos(ang) * (i * 18), oy + Math.sin(ang) * (i * 12), p.faction, ang, p.tier, '#74c0fc');
    }
    p.vx += Math.cos(ang) * 580;
    p.vy += Math.sin(ang) * 430;
    jsState.effects.push({ type: 'WIND', x: ox, y: oy, ang, maxR: 84, color: '#a5d8ff', life: 0.26, maxLife: 0.26 });
    jsState.effects.push({ type: 'RING', x: ox, y: oy, maxR: 58, color: '#74c0fc', life: 0.24, maxLife: 0.24 });
    spawnSparks(ox, oy - 16, '#e7f5ff', 10, 190, ang + Math.PI, 0.9);
    addFloat(p.x, p.y - 52, '경공!', '#74c0fc', 13);
  }

  function findNearestEnemyFor(u) {
    let target = null, bestD = 99999;
    if (u.faction === jsState.playerFaction && jsState.order === 'FOCUS' && jsState.focusTarget && jsState.focusTarget.alive) {
      return { target: jsState.focusTarget, dist: Math.hypot(jsState.focusTarget.x - u.x, jsState.focusTarget.y - u.y) };
    }
    for (const o of jsState.units) {
      if (!o.alive || o.faction === u.faction) continue;
      const d = Math.hypot(o.x - u.x, o.y - u.y);
      if (d < bestD) { bestD = d; target = o; }
    }
    return { target, dist: bestD };
  }

  function castUnitSkill(u, code, targetOverride) {
    if (!u || !u.alive) return false;
    const fm = FACTION_META[u.faction];
    const near = targetOverride ? { target: targetOverride, dist: Math.hypot(targetOverride.x - u.x, targetOverride.y - u.y) } : findNearestEnemyFor(u);
    const tgt = near.target;
    const aimAng = tgt ? Math.atan2(tgt.y - u.y, tgt.x - u.x) : u.angle;

    if (code === 'Q') {
      if (u.cdQ > 0) return false;
      u.cdQ = u.isPlayer ? 8.5 : (10.0 + Math.random() * 4.0);
      jsState.effects.push({ type: 'RING', x: u.x, y: u.y, maxR: 136, color: fm.color, life: 0.34, maxLife: 0.34 });
      for (let k = 0; k < 3; k++) {
        jsState.slashes.push({
          x: u.x, y: u.y - 22,
          ang: aimAng + (k * Math.PI * 2) / 3,
          color: k === 0 ? '#ffe066' : fm.color,
          radius: 78, arc: 1.55, flip: 1,
          life: 0.32, maxLife: 0.32, heavy: true
        });
      }
      spawnSparks(u.x, u.y - 20, fm.color, 18, 260);
      if (u.isPlayer) triggerShake(7, 0.20);
      for (const o of jsState.units) {
        if (!o.alive || o.faction === u.faction) continue;
        if (Math.hypot(o.x - u.x, o.y - u.y) <= 132) applySafeDamage(u, o, true);
      }
      if (u.isPlayer) addFloat(u.x, u.y - 54, '회전참!', '#ffe066', 15);
      return true;
    }
    if (code === 'E') {
      if (u.cdE > 0) return false;
      u.cdE = u.isPlayer ? 12.0 : (14.0 + Math.random() * 5.0);
      const ox = u.x, oy = u.y;
      const tx = tgt ? u.x + Math.cos(aimAng) * Math.min(125, near.dist) : u.x + Math.cos(u.angle) * 90;
      const ty = tgt ? u.y + Math.sin(aimAng) * Math.min(125, near.dist) : u.y + Math.sin(u.angle) * 90;
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        spawnAfterimage(ox + (tx - ox) * t, oy + (ty - oy) * t, u.faction, aimAng, u.tier, fm.color);
      }
      u.angle = aimAng;
      u.x = tx; u.y = ty;
      jsState.telegraphs.push({ type: 'SLAM', caster: u, faction: u.faction, x: tx, y: ty, radius: 118, timer: 0.44, maxTimer: 0.44, color: fm.color });
      if (u.isPlayer) { addFloat(u.x, u.y - 54, '도약강타!', '#74c0fc', 15); triggerShake(5, 0.14); }
      return true;
    }
    if (code === 'F') {
      if (u.cdF > 0) return false;
      u.cdF = u.isPlayer ? 8.0 : (10.0 + Math.random() * 4.0);
      u.angle = aimAng;
      jsState.waves.push({
        caster: u, faction: u.faction,
        x: u.x + Math.cos(aimAng) * 20, y: u.y + Math.sin(aimAng) * 20,
        vx: Math.cos(aimAng) * 460, vy: Math.sin(aimAng) * 460,
        ang: aimAng, color: fm.color, life: 0.85, hits: new Set()
      });
      if (u.isPlayer) addFloat(u.x, u.y - 54, '검기파!', '#a9e34b', 14);
      return true;
    }
    if (code === 'V') {
      if (u.cdV > 0) return false;
      u.cdV = u.isPlayer ? 24.0 : (24.0 + Math.random() * 6.0);
      jsState.telegraphs.push({ type: 'DOMAIN', caster: u, faction: u.faction, x: u.x, y: u.y, radius: 190, timer: 0.60, maxTimer: 0.60, color: fm.color });
      if (u.isPlayer) addFloat(u.x, u.y - 58, '대광역진!', '#ffd43b', 15);
      else if (u.isNamedMaster && u.skillName) addFloat(u.x, u.y - 68, `${u.name} · ${u.skillName}!`, '#ffd43b', 14);
      return true;
    }
    return false;
  }

  function syncSkillButtons() {
    const p = jsState.playerUnit;
    if (!p) return;
    const slots = [
      ['mBtnWhirl', 'mCdWhirl', 'mTxtWhirl', p.cdQ, 8.5],
      ['mBtnSlam', 'mCdSlam', 'mTxtSlam', p.cdE, 12.0],
      ['mBtnWave', 'mCdWave', 'mTxtWave', p.cdF, 8.0],
      ['mBtnDomain', 'mCdDomain', 'mTxtDomain', p.cdV, 24.0],
      ['mBtnDash', 'mCdDash', 'mTxtDash', p.cdDash || 0, 0.75]
    ];
    for (const [bId, cdId, txtId, cd, maxCd] of slots) {
      const btn = document.getElementById(bId);
      if (btn) btn.classList.remove('no-qi');
      const cdEl = document.getElementById(cdId);
      if (cdEl) cdEl.style.height = (cd > 0.05 ? Math.min(100, (cd / maxCd) * 100) : 0) + '%';
      const txtEl = document.getElementById(txtId);
      if (txtEl) txtEl.textContent = cd > 0.05 ? cd.toFixed(1) : '';
    }
  }

  function computeRewardSummary() {
    const won = jsState.winner === jsState.playerFaction;
    const wg = jsState.mode === 'WAR' && jsState.warGrade ? jsState.warGrade : null;
    const warPassed = !!(wg && jsState.merit >= 100);
    const expGain = jsState.expEarned + 600 + (won ? 900 : 0) + (warPassed ? (wg.bonusExp || 0) : 0);
    const silverGain = 80 + jsState.merit * 3 + (warPassed ? 180 : 0);
    const stoneGain = Math.min(8, jsState.masterKills + (won ? 2 : 0));
    const lootCount = Math.min(3, (jsState.bossKills > 0 ? 1 : 0) + (jsState.masterKills >= 2 ? 1 : 0) + (jsState.merit >= 100 ? 1 : 0));
    const lootMinRar = jsState.bossKills > 0 ? 3 : 2;
    const warRewardMinRar = warPassed ? (wg.rewardMinRar || 2) : 0;
    const preferredSlot = (warPassed && won) ? (jsState.preferredSlot || 'WEAPON') : null;
    return { mode: jsState.mode, merit: jsState.merit, expGain, silverGain, stoneGain, lootCount, lootMinRar, warRewardMinRar, preferredSlot };
  }

  function claimRewards() {
    if (jsState.rewardsClaimed) return null;
    jsState.rewardsClaimed = true;
    const summary = computeRewardSummary();
    if (window.__mumuBridge && typeof window.__mumuBridge.applyJeongsaReward === 'function') {
      return window.__mumuBridge.applyJeongsaReward(summary);
    }
    return null;
  }

  function showResultOverlay(ended, titleText) {
    const counts = getCounts();
    const rw = computeRewardSummary();
    const won = jsState.winner === jsState.playerFaction;
    const btLine = jsState.mode === 'BREAKTHROUGH'
      ? (jsState.merit >= 100 ? '<br><b style="color:#ffd43b;">⚡ 전공 100 달성 — 경지 돌파 성공!</b>' : `<br><span style="color:#ffa94d;">전공 부족 — 절반(${Math.floor(jsState.merit / 2)}점) 이월 후 재도전</span>`)
      : '';
    const warPickHtml = (rw.warRewardMinRar > 0 && won)
      ? `<div style="margin:8px 0 6px;padding:8px;border:1px solid #c9a66b;border-radius:6px;background:rgba(40,30,16,0.75);">
          <div style="font-size:12px;color:#ffd43b;margin-bottom:5px;">🎁 ${jsState.warGrade.name} 승리 확정 보상 종류 선택 (${jsState.warGrade.rewardLabel})</div>
          <div style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap;">
            ${[['WEAPON','무기'],['ARMOR','갑옷'],['RELIC','비급'],['RING','반지'],['BOOTS','신발']].map(([sk,sl]) =>
              `<button class="js-ord-btn js-slot-pick${jsState.preferredSlot === sk ? ' active' : ''}" data-slot="${sk}" style="padding:4px 9px;font-size:11px;">${sl}</button>`
            ).join('')}
          </div>
        </div>`
      : (rw.warRewardMinRar > 0 ? `<br><b style="color:#74c0fc;">🎁 ${jsState.warGrade.name} 확정 보상: ${jsState.warGrade.rewardLabel} (무작위)</b>` : '');
    resultEl.style.display = 'block';
    resultEl.innerHTML = `
      <div style="font-size:18px;font-weight:800;color:#ffd43b;margin-bottom:8px;">${titleText}</div>
      <div style="font-size:13px;line-height:1.7;margin-bottom:10px;">
        생존: <span style="color:#4dabf7;">정파 ${counts.JEONGPA}</span> · <span style="color:#51cf66;">사파 ${counts.SAPA}</span> · <span style="color:#ff6b6b;">마교 ${counts.CHEONMA}</span><br>
        획득 전공: <b style="color:#74c0fc;">${jsState.merit}/100점</b> · 고수 격파 ${jsState.masterKills}명 · 경과 ${formatTime(jsState.elapsed)}<br>
        전리품: 수련도 <b>+${rw.expGain.toLocaleString()}</b> · 은화 <b>+${rw.silverGain}</b> · 강화석 <b>+${rw.stoneGain}</b>${rw.lootCount > 0 ? ` · 장비 <b>${rw.lootCount}개</b>` : ''}${btLine}<br>
        한 방 탈락 횟수: <b style="color:${jsState.oneHitKills === 0 ? '#69db7c' : '#ff6b6b'};">${jsState.oneHitKills}회</b>
      </div>
      ${warPickHtml}
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
        ${ended ? '' : '<button id="jsBtnSpectate" class="js-ord-btn">계속 관전</button>'}
        <button id="jsBtnRestart" class="js-ord-btn">게시판 열기</button>
        <button id="jsBtnCloseRes" class="js-ord-btn" style="background:#2b5c34;border-color:#69db7c;color:#d3f9d8;">보상 정산 & 퇴장</button>
      </div>
    `;
    resultEl.querySelectorAll('.js-slot-pick').forEach(btn => {
      btn.onclick = () => {
        jsState.preferredSlot = btn.dataset.slot;
        resultEl.querySelectorAll('.js-slot-pick').forEach(b => b.classList.toggle('active', b === btn));
      };
    });
    const sp = resultEl.querySelector('#jsBtnSpectate');
    if (sp) sp.onclick = () => { resultEl.style.display = 'none'; };
    resultEl.querySelector('#jsBtnRestart').onclick = () => { claimRewards(); stopJeongsaTrial(); openWarBoard(); };
    resultEl.querySelector('#jsBtnCloseRes').onclick = () => { claimRewards(); stopJeongsaTrial(); };
  }

  function getCounts() {
    const c = { JEONGPA: 0, SAPA: 0, CHEONMA: 0 };
    for (const u of jsState.units) if (u.alive) c[u.faction]++;
    return c;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function update(dt) {
    if (jsState.shakeTime > 0) {
      jsState.shakeTime = Math.max(0, jsState.shakeTime - dt);
      if (jsState.shakeTime <= 0) jsState.shakeAmp = 0;
    }
    if (jsState.hitstop > 0) {
      jsState.hitstop = Math.max(0, jsState.hitstop - dt);
      return;
    }
    if (!jsState.winner) {
      jsState.elapsed += dt;
      if (jsState.elapsed >= 240) {
        const shrinkT = Math.min(1, (jsState.elapsed - 240) / 60);
        jsState.arenaRadius = 920 - (920 - jsState.minRadius) * shrinkT;
      }
      if (jsState.playerUnit && jsState.playerUnit.alive) {
        jsState.surviveTick += dt;
        if (jsState.surviveTick >= 30) { jsState.surviveTick -= 30; jsState.merit += 5; }
      }
    }

    const units = jsState.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      if (u.atkCd > 0) u.atkCd -= dt;
      if (u.cdQ > 0) u.cdQ -= dt;
      if (u.cdE > 0) u.cdE -= dt;
      if (u.cdF > 0) u.cdF -= dt;
      if (u.cdV > 0) u.cdV -= dt;
      if (u.cdDash > 0) u.cdDash -= dt;
      if (u.invuln > 0) u.invuln -= dt;
      if (u.hitFlash > 0) u.hitFlash -= dt;
      if (u.stagger > 0) u.stagger -= dt;

      if (u.isPlayer) {
        let mx = 0, my = 0;
        if (jsState.keys.KeyW || jsState.keys.ArrowUp) my -= 1;
        if (jsState.keys.KeyS || jsState.keys.ArrowDown) my += 1;
        if (jsState.keys.KeyA || jsState.keys.ArrowLeft) mx -= 1;
        if (jsState.keys.KeyD || jsState.keys.ArrowRight) mx += 1;
        if (jsState.touchActive) { mx = jsState.touchDx; my = jsState.touchDy; }
        const mag = Math.hypot(mx, my);
        if (mag > 0.05) {
          const sp = 215;
          u.vx += ((mx / Math.max(1, mag)) * sp - u.vx) * 12 * dt;
          u.vy += ((my / Math.max(1, mag)) * sp * 0.78 - u.vy) * 12 * dt;
          u.angle = Math.atan2(my, mx);
        } else if (jsState.autoBattle && u.stagger <= 0) {
          const near = findNearestEnemyFor(u);
          if (near.target) {
            const ang = Math.atan2(near.target.y - u.y, near.target.x - u.x);
            u.angle = ang;
            const holdWait = jsState.order === 'HOLD' && near.dist > 175;
            if (!holdWait) {
              if (near.dist > 68) {
                u.vx += (Math.cos(ang) * 170 - u.vx) * 7 * dt;
                u.vy += (Math.sin(ang) * 132 - u.vy) * 7 * dt;
              }
              if (near.dist <= 185 && u.cdV <= 0) castUnitSkill(u, 'V', near.target);
              else if (near.dist <= 165 && u.cdE <= 0) castUnitSkill(u, 'E', near.target);
              else if (near.dist <= 122 && u.cdQ <= 0) castUnitSkill(u, 'Q', near.target);
              else if (near.dist <= 270 && u.cdF <= 0) castUnitSkill(u, 'F', near.target);
              else if (near.dist <= 118 && u.atkCd <= 0) performPlayerAttack();
            }
          }
        }
      } else if (u.stagger <= 0) {
        const near = findNearestEnemyFor(u);
        const target = near.target;
        const bestD = near.dist;
        const formationAlly = (u.faction === jsState.playerFaction && jsState.order === 'FORMATION' && jsState.playerUnit && jsState.playerUnit.alive);
        const holdOrder = (u.faction === jsState.playerFaction && jsState.order === 'HOLD' && bestD > 165);
        if (formationAlly && Math.hypot(jsState.playerUnit.x - u.x, jsState.playerUnit.y - u.y) > 95) {
          const ang = Math.atan2(jsState.playerUnit.y - u.y, jsState.playerUnit.x - u.x);
          u.vx += (Math.cos(ang) * 145 - u.vx) * 6 * dt;
          u.vy += (Math.sin(ang) * 110 - u.vy) * 6 * dt;
          u.angle = ang;
        } else if (holdOrder) {
          const ang = Math.atan2(-u.y, -u.x);
          const distC = Math.hypot(u.x, u.y);
          if (distC > jsState.arenaRadius * 0.7) {
            u.vx += (Math.cos(ang) * 80 - u.vx) * 5 * dt;
            u.vy += (Math.sin(ang) * 60 - u.vy) * 5 * dt;
          }
        } else if (target) {
          const ang = Math.atan2(target.y - u.y, target.x - u.x);
          u.angle = ang;
          if (u.tier === 2 && bestD <= 185 && u.cdV <= 0) castUnitSkill(u, 'V', target);
          else if (u.tier === 2 && bestD <= 165 && u.cdE <= 0) castUnitSkill(u, 'E', target);
          else if (u.tier >= 1 && bestD <= 265 && u.cdF <= 0) castUnitSkill(u, 'F', target);
          else if (bestD <= 120 && u.cdQ <= 0) castUnitSkill(u, 'Q', target);
          if (bestD > 58) {
            const spd = u.role === 'FLANK' ? 140 : (u.role === 'CHARGE' ? 128 : 112);
            u.vx += (Math.cos(ang) * spd - u.vx) * 6 * dt;
            u.vy += (Math.sin(ang) * spd * 0.78 - u.vy) * 6 * dt;
          } else if (u.atkCd <= 0) {
            u.atkCd = 0.78 + Math.random() * 0.35;
            jsState.slashes.push({ x: u.x, y: u.y - 18, ang, color: FACTION_META[u.faction].color, life: 0.14, maxLife: 0.14 });
            applySafeDamage(u, target, false);
          }
        }
      }

      // 단단한 충돌 분리 (통과 방지, 경공 무적 중에는 통과 허용)
      const isStrongCheck = (jsState.frameTick % 2) === 0 || jsState.mode === 'TOWER' || u.isPlayer;
      if (isStrongCheck && !(u.invuln > 0)) {
        for (let j = i + 1; j < units.length; j++) {
          const o = units[j];
          if (!o.alive || o.invuln > 0) continue;
          const dx = o.x - u.x, dy = o.y - u.y;
          const minD = (u.isPlayer || o.isPlayer) ? 46 : 38;
          if (Math.abs(dx) > minD || Math.abs(dy) > minD) continue;
          const d = Math.hypot(dx, dy);
          if (d < minD) {
            const nx = d > 0.001 ? dx / d : Math.cos(u.angle || 0);
            const ny = d > 0.001 ? dy / d : Math.sin(u.angle || 0);
            const overlap = (minD - d);
            const uShare = u.isPlayer ? 0 : (o.isPlayer ? 1 : 0.5);
            const oShare = 1 - uShare;
            u.x -= nx * overlap * uShare; u.y -= ny * overlap * uShare;
            o.x += nx * overlap * oShare; o.y += ny * overlap * oShare;
            if (!u.isPlayer) {
              const uIn = u.vx * nx + u.vy * ny;
              if (uIn > 0) { u.vx -= nx * uIn; u.vy -= ny * uIn; }
            }
            if (!o.isPlayer) {
              const oIn = o.vx * (-nx) + o.vy * (-ny);
              if (oIn > 0) { o.vx += nx * oIn; o.vy += ny * oIn; }
            }
          }
        }
      }

      u.x += u.vx * dt;
      u.y += u.vy * dt;
      const damp = Math.pow(0.84, dt * 60);
      u.vx *= damp; u.vy *= damp;
      const spd = Math.hypot(u.vx, u.vy);
      if (spd > 18) u.walkPhase += (spd * dt) / 30;

      // 전장 경계 클램핑
      const dC = Math.hypot(u.x, u.y / 0.72);
      if (dC > jsState.arenaRadius) {
        const s = jsState.arenaRadius / dC;
        u.x *= s; u.y *= s;
      }
    }
    jsState.frameTick++;
    if (!jsState.winner && jsState.playerUnit && jsState.playerUnit.alive) {
      jsState.noCombatSec += dt;
      if (jsState.noCombatSec >= 75) {
        jsState.noCombatSec -= 10;
        jsState.merit = Math.max(0, jsState.merit - 1);
        addFloat(jsState.playerUnit.x, jsState.playerUnit.y - 62, '무교전 -1 전공', '#ff8787', 12);
      }
    }

    // 예고 장판(강타/대광역진) 발동
    for (let i = jsState.telegraphs.length - 1; i >= 0; i--) {
      const tg = jsState.telegraphs[i];
      tg.timer -= dt;
      if (tg.timer <= 0) {
        jsState.effects.push({ type: 'RING', x: tg.x, y: tg.y, maxR: tg.radius, color: tg.color, life: 0.40, maxLife: 0.40 });
        jsState.effects.push({ type: 'RING', x: tg.x, y: tg.y, maxR: tg.radius * 0.65, color: '#ffffff', life: 0.28, maxLife: 0.28 });
        if (tg.type === 'SLAM') {
          jsState.effects.push({ type: 'CRACK', x: tg.x, y: tg.y, maxR: tg.radius * 0.85, color: '#ffd43b', life: 0.72, maxLife: 0.72 });
          spawnSparks(tg.x, tg.y - 12, '#ffe066', 20, 270);
          triggerShake(11, 0.26);
        } else if (tg.type === 'DOMAIN') {
          jsState.effects.push({ type: 'PILLAR', x: tg.x, y: tg.y, maxR: tg.radius * 0.55, color: tg.color, life: 0.52, maxLife: 0.52 });
          spawnSparks(tg.x, tg.y - 24, tg.color, 26, 260);
          triggerShake(9, 0.24);
        }
        for (const o of units) {
          if (!o.alive) continue;
          const d = Math.hypot(o.x - tg.x, o.y - tg.y);
          if (d > tg.radius) continue;
          if (o.faction !== tg.faction) {
            if (tg.caster) applySafeDamage(tg.caster, o, true);
          } else if (tg.type === 'DOMAIN') {
            o.hp = Math.min(o.maxHp, o.hp + Math.round(o.maxHp * 0.04));
          }
        }
        jsState.telegraphs.splice(i, 1);
      }
    }

    // 비행 검기파 업데이트
    for (let i = jsState.waves.length - 1; i >= 0; i--) {
      const w = jsState.waves[i];
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.life -= dt;
      if ((jsState.frameTick % 2) === 0) {
        spawnSparks(w.x, w.y - 18, w.color, 1, 70, w.ang + Math.PI, 0.8);
      }
      for (const o of units) {
        if (!o.alive || o.faction === w.faction || w.hits.has(o.id)) continue;
        if (Math.hypot(o.x - w.x, o.y - w.y) <= 38) {
          w.hits.add(o.id);
          if (w.caster) applySafeDamage(w.caster, o, true);
        }
      }
      if (w.life <= 0) jsState.waves.splice(i, 1);
    }

    for (let i = jsState.effects.length - 1; i >= 0; i--) {
      jsState.effects[i].life -= dt;
      if (jsState.effects[i].life <= 0) jsState.effects.splice(i, 1);
    }
    for (let i = jsState.particles.length - 1; i >= 0; i--) {
      const pt = jsState.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.88, dt * 60);
      pt.vy *= Math.pow(0.88, dt * 60);
      pt.vy += 120 * dt;
      pt.life -= dt;
      if (pt.life <= 0) jsState.particles.splice(i, 1);
    }
    for (let i = jsState.afterimages.length - 1; i >= 0; i--) {
      jsState.afterimages[i].life -= dt;
      if (jsState.afterimages[i].life <= 0) jsState.afterimages.splice(i, 1);
    }
    for (let i = jsState.slashes.length - 1; i >= 0; i--) {
      jsState.slashes[i].life -= dt;
      if (jsState.slashes[i].life <= 0) jsState.slashes.splice(i, 1);
    }
    for (let i = jsState.floats.length - 1; i >= 0; i--) {
      jsState.floats[i].y -= 26 * dt;
      jsState.floats[i].life -= dt;
      if (jsState.floats[i].life <= 0) jsState.floats.splice(i, 1);
    }
    syncSkillButtons();

    const counts = getCounts();
    if (jsState.mode === 'TOWER' && jsState.towerMeta) {
      const boss = jsState.units.find(u => !u.isPlayer);
      const p = jsState.playerUnit;
      const bPct = boss ? Math.max(0, Math.round((boss.hp / boss.maxHp) * 100)) : 0;
      const pPct = p ? Math.max(0, Math.round((p.hp / p.maxHp) * 100)) : 0;
      hudCountsEl.innerHTML = `<span style="color:#ffe066;">나 ${pPct}%</span> vs <span style="color:${FACTION_META[jsState.towerMeta.factionKey].color};">${jsState.towerMeta.name} ${bPct}%</span>`;
      hudTimerEl.textContent = formatTime(jsState.elapsed);
      hudMeritEl.textContent = `연환전 ${jsState.towerMeta.floor}/18층`;
      hudMeritEl.style.color = '#ffd43b';
      if (!jsState.winner) {
        if (boss && !boss.alive) {
          jsState.winner = jsState.playerFaction;
          showTowerResultOverlay(true);
        } else if (p && !p.alive) {
          jsState.winner = jsState.towerMeta.factionKey;
          showTowerResultOverlay(false);
        }
      }
      return;
    }
    hudCountsEl.innerHTML = `<span style="color:#4dabf7;">정파 ${counts.JEONGPA}</span> · <span style="color:#51cf66;">사파 ${counts.SAPA}</span> · <span style="color:#ff6b6b;">마교 ${counts.CHEONMA}</span>`;
    hudTimerEl.textContent = formatTime(jsState.elapsed);
    hudMeritEl.textContent = jsState.merit >= 100 ? `전공 ${jsState.merit}/100 ★돌파` : `전공 ${jsState.merit}/100`;
    hudMeritEl.style.color = jsState.merit >= 100 ? '#ffd43b' : '#74c0fc';

    if (!jsState.winner) {
      const aliveFactions = FACTION_ORDER.filter(fk => counts[fk] > 0);
      if (aliveFactions.length <= 1 || jsState.elapsed >= 300) {
        jsState.winner = aliveFactions[0] || jsState.playerFaction;
        if (jsState.winner === jsState.playerFaction) jsState.merit += 30;
        const wName = FACTION_META[jsState.winner].name;
        showResultOverlay(true, `🏆 ${wName} 승리!`);
      }
    }
  }

  function render() {
    const W = window.innerWidth, H = window.innerHeight;
    ctx.fillStyle = '#171310';
    ctx.fillRect(0, 0, W, H);
    const cam = (jsState.playerUnit && jsState.playerUnit.alive) ? jsState.playerUnit : (jsState.units.find(u => u.alive) || { x: 0, y: 0 });
    const ox = W / 2 - cam.x * 0.55;
    const oy = H / 2 - cam.y * 0.55;
    const sh = jsState.shakeTime > 0 ? jsState.shakeAmp : 0;
    const sx = sh ? (Math.random() - 0.5) * sh * 2 : 0;
    const sy = sh ? (Math.random() - 0.5) * sh * 2 : 0;

    ctx.save();
    ctx.translate(W / 2 + sx, H / 2 + sy);
    ctx.scale(0.78, 0.78);
    ctx.translate(ox - W / 2, oy - H / 2);

    // 전장 바닥 (천하비무대 타일 패턴 + 가장자리 비네트 + 축소 경계 원)
    ctx.save();
    ctx.scale(1, 0.72);
    ctx.beginPath();
    ctx.arc(0, 0, jsState.arenaRadius, 0, Math.PI * 2);
    ctx.save();
    ctx.clip();
    if (!jsState.floorPattern && jsState.floorImg && jsState.floorImg.complete && jsState.floorImg.naturalWidth > 0) {
      jsState.floorPattern = ctx.createPattern(jsState.floorImg, 'repeat');
    }
    if (jsState.floorPattern) {
      ctx.fillStyle = jsState.floorPattern;
      ctx.fillRect(-jsState.arenaRadius, -jsState.arenaRadius, jsState.arenaRadius * 2, jsState.arenaRadius * 2);
    } else {
      ctx.fillStyle = '#26211b';
      ctx.fillRect(-jsState.arenaRadius, -jsState.arenaRadius, jsState.arenaRadius * 2, jsState.arenaRadius * 2);
    }
    // 중앙 대비를 살리고 가장자리를 어둡게 눌러 캐릭터 가독성 확보
    const vig = ctx.createRadialGradient(0, 0, jsState.arenaRadius * 0.25, 0, 0, jsState.arenaRadius);
    vig.addColorStop(0, 'rgba(0,0,0,0.08)');
    vig.addColorStop(0.75, 'rgba(0,0,0,0.28)');
    vig.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(-jsState.arenaRadius, -jsState.arenaRadius, jsState.arenaRadius * 2, jsState.arenaRadius * 2);
    ctx.restore();

    const isShrinking = jsState.elapsed >= 240;
    ctx.strokeStyle = isShrinking ? 'rgba(255,95,95,0.88)' : 'rgba(229,198,135,0.72)';
    ctx.lineWidth = isShrinking ? 6 : 4;
    ctx.beginPath(); ctx.arc(0, 0, jsState.arenaRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,224,130,0.22)'; ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.arc(0, 0, jsState.arenaRadius * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 비무대 외곽 깃발 장식 (성능 부담 없는 정적 드로잉)
    if (jsState.bannerImg && jsState.bannerImg.complete && jsState.bannerImg.naturalWidth > 0) {
      const bScale = 0.52;
      const bw = jsState.bannerImg.naturalWidth * bScale;
      const bh = jsState.bannerImg.naturalHeight * bScale;
      for (let bi = 0; bi < 6; bi++) {
        const ba = (bi / 6) * Math.PI * 2 + Math.PI / 6;
        const bx = Math.cos(ba) * (jsState.arenaRadius + 14);
        const by = Math.sin(ba) * (jsState.arenaRadius + 14) * 0.72;
        ctx.drawImage(jsState.bannerImg, bx - bw / 2, by - bh + 8, bw, bh);
      }
    }

    // 예고 장판(강타/대광역진) 바닥 표시 — 유닛 아래 렌더링
    for (const tg of jsState.telegraphs) {
      const prog = 1 - Math.max(0, tg.timer / tg.maxTimer);
      ctx.save();
      ctx.translate(tg.x, tg.y);
      ctx.scale(1, 0.72);
      ctx.fillStyle = tg.type === 'DOMAIN' ? 'rgba(255,212,59,0.14)' : 'rgba(255,82,82,0.16)';
      ctx.beginPath(); ctx.arc(0, 0, tg.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = tg.color;
      ctx.globalAlpha = 0.22;
      ctx.beginPath(); ctx.arc(0, 0, tg.radius * prog, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = tg.color;
      ctx.lineWidth = tg.type === 'DOMAIN' ? 4 : 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(0, 0, tg.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const sorted = [...jsState.units].filter(u => u.alive).sort((a, b) => a.y - b.y);
    for (const u of sorted) {
      const fm = FACTION_META[u.faction];
      const sc = u.tier === 2 ? 0.44 : (u.tier === 1 ? 0.40 : 0.36);
      // 그림자 + 문파 링 (+ 명인 검기·강기 오라)
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.scale(1, 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.arc(0, 0, u.isPlayer ? 24 : 20, 0, Math.PI * 2); ctx.fill();
      if (u.aura >= 2) {
        ctx.strokeStyle = fm.color;
        ctx.globalAlpha = 0.42 + 0.18 * Math.sin(jsState.elapsed * 5 + u.walkPhase);
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (u.aura === 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = u.isPlayer ? '#ffe066' : (u.isNamedMaster ? '#ffd43b' : fm.ring);
      ctx.lineWidth = u.isPlayer ? 4 : (u.isNamedMaster ? 3 : 2.5);
      ctx.beginPath(); ctx.arc(0, 0, u.isPlayer ? 26 : (u.isNamedMaster ? 23 : 21), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      const pack = jsState.sprites[u.spriteFaction || u.faction];
      const spd = Math.hypot(u.vx, u.vy);
      let img = null, flipX = Math.cos(u.angle) < 0;
      if (pack) {
        const list = spd > 22
          ? (pack.RUN_E && pack.RUN_E.length >= 4 ? pack.RUN_E : (pack.E || pack.S))
          : (pack.IDLE_S || pack.S);
        if (list && list.length > 0) {
          img = list[spd > 22 ? (Math.floor(u.walkPhase * 1.4) % list.length) : 0];
        }
      }
      ctx.save();
      ctx.translate(u.x, u.y);
      if (u.hitFlash > 0) ctx.globalAlpha = 0.62;
      if (img && img.complete && img.naturalWidth > 0) {
        const dw = img.naturalWidth * sc;
        const dh = img.naturalHeight * sc;
        const ax = typeof img._ax === 'number' ? img._ax : 0.5;
        const ay = typeof img._ay === 'number' ? img._ay : 1.0;
        if (flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw * ax, -dh * ay + 4, dw, dh);
      } else {
        ctx.fillStyle = fm.color;
        ctx.beginPath(); ctx.arc(0, -24, 14, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // HP 바 & 이름
      const bw = u.isPlayer ? 44 : (u.isNamedMaster ? 42 : 34);
      const by = u.y - (u.tier === 2 ? 90 : 78);
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(u.x - bw / 2, by, bw, 5);
      ctx.fillStyle = u.isPlayer ? '#ffe066' : fm.color;
      ctx.fillRect(u.x - bw / 2, by, bw * (u.hp / u.maxHp), 5);
      if (u.isPlayer || u.tier >= 1 || u.isNamedMaster) {
        const label = u.isNamedMaster && u.title ? `[${u.title}] ${u.name}` : u.name;
        ctx.font = u.isNamedMaster ? '800 10.5px "Noto Serif KR", sans-serif' : '700 10.5px "Noto Serif KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000'; ctx.fillText(label, u.x + 1, by - 3);
        ctx.fillStyle = u.isPlayer ? '#ffe066' : (u.isNamedMaster ? fm.color : '#f1f3f5'); ctx.fillText(label, u.x, by - 4);
      }
    }

    // 경공/도약 잔상(고스트)
    for (const gh of jsState.afterimages) {
      const a = Math.max(0, gh.life / gh.maxLife);
      ctx.save();
      ctx.translate(gh.x, gh.y);
      ctx.globalAlpha = a * 0.42;
      const pack = jsState.sprites[gh.faction];
      const img = pack && (pack.IDLE_S || pack.S) && (pack.IDLE_S || pack.S)[0];
      const sc = gh.tier === 2 ? 0.44 : (gh.tier === 1 ? 0.40 : 0.36);
      if (img && img.complete && img.naturalWidth > 0) {
        const dw = img.naturalWidth * sc;
        const dh = img.naturalHeight * sc;
        const ax = typeof img._ax === 'number' ? img._ax : 0.5;
        const ay = typeof img._ay === 'number' ? img._ay : 1.0;
        if (Math.cos(gh.angle) < 0) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw * ax, -dh * ay + 4, dw, dh);
      } else {
        ctx.fillStyle = gh.color;
        ctx.beginPath(); ctx.arc(0, -24, 15, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // 회전참/강타/대광역진/경공 이펙트
    for (const ef of jsState.effects) {
      const a = Math.max(0, ef.life / ef.maxLife);
      if (ef.type === 'CRACK') {
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.scale(1, 0.72);
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 3 * a + 1;
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2 + 0.2;
          const len = ef.maxR * (0.65 + (k % 2) * 0.35);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang + 0.08) * len * 0.5, Math.sin(ang + 0.08) * len * 0.5);
          ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
          ctx.stroke();
        }
        ctx.restore();
      } else if (ef.type === 'PILLAR') {
        const w = ef.maxR * (0.55 + 0.45 * (1 - a));
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.globalAlpha = a * 0.34;
        ctx.fillStyle = ef.color;
        ctx.fillRect(-w / 2, -260, w, 260);
        ctx.globalAlpha = a * 0.55;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w * 0.16, -260, w * 0.32, 260);
        ctx.restore();
      } else if (ef.type === 'WIND') {
        ctx.save();
        ctx.translate(ef.x, ef.y - 20);
        ctx.rotate(ef.ang);
        ctx.globalAlpha = a * 0.8;
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.5;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(-10 - (1 - a) * 32, k * 14);
          ctx.lineTo(42 + (1 - a) * 28, k * 14);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        const r = ef.maxR * (0.35 + 0.65 * (1 - a));
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.scale(1, 0.72);
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 7 * a + 2;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // 비행 검기파 투사체
    for (const w of jsState.waves) {
      const a = Math.min(1, w.life / 0.25);
      ctx.save();
      ctx.translate(w.x, w.y - 20);
      ctx.rotate(w.ang);
      ctx.globalAlpha = a * 0.38;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(-4, 0, 29, -1.02, 1.02); ctx.stroke();
      ctx.globalAlpha = a * 0.95;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, 28, -0.98, 0.98); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(4, 0, 24, -0.82, 0.82); ctx.stroke();
      ctx.restore();
    }

    // 다중 검기 호 (바깥 광채 + 안쪽 날카로운 흰색 코어)
    for (const s of jsState.slashes) {
      const a = Math.max(0, s.life / s.maxLife);
      const rad = s.radius || 46;
      const arc = s.arc || 0.78;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.ang);
      if (s.flip === -1) ctx.scale(1, -1);
      ctx.globalAlpha = a * 0.38;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.heavy ? 18 * a + 4 : 12 * a + 3;
      ctx.beginPath(); ctx.arc(0, 0, rad + 2, -arc, arc); ctx.stroke();
      ctx.globalAlpha = a * 0.92;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.heavy ? 9 * a + 2 : 6 * a + 1.5;
      ctx.beginPath(); ctx.arc(0, 0, rad, -arc * 0.94, arc * 0.94); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = s.heavy ? 3.5 * a + 1 : 2.2 * a + 0.8;
      ctx.beginPath(); ctx.arc(2, 0, rad - 3, -arc * 0.78, arc * 0.78); ctx.stroke();
      ctx.restore();
    }

    // 히트 스파크 파티클
    for (const pt of jsState.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * a + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const f of jsState.floats) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `800 ${f.size}px "Noto Serif KR", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!jsState.active) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - (jsState.lastTs || ts)) / 1000));
    jsState.lastTs = ts;
    update(dt);
    render();
    jsState.rafId = requestAnimationFrame(loop);
  }

  function detectCurrentFaction() {
    const tag = document.getElementById('uiFactionTag');
    const txt = tag ? tag.textContent : '';
    if (txt.includes('사파')) return 'SAPA';
    if (txt.includes('천마') || txt.includes('마교')) return 'CHEONMA';
    return 'JEONGPA';
  }

  function startJeongsaTrial(forceFaction, opts) {
    buildUI();
    loadAssets();
    closeWarBoard();
    const ps = (window.__mumuBridge && typeof window.__mumuBridge.getPlayerState === 'function')
      ? window.__mumuBridge.getPlayerState() : null;
    jsState.playerFaction = forceFaction || (ps && ps.factionKey) || detectCurrentFaction();
    const wg = (opts && opts.warGrade) ? opts.warGrade : null;
    jsState.warGrade = wg;
    jsState.towerMeta = null;
    jsState.preferredSlot = 'WEAPON';
    if (wg) jsState.mode = 'WAR';
    else if (opts && opts.mode) jsState.mode = opts.mode;
    else jsState.mode = (ps && ps.canBreakthrough && ps.realmIdx < 7) ? 'BREAKTHROUGH' : 'FREE';
    jsState.active = true;
    jsState.elapsed = 0;
    jsState.arenaRadius = 920;
    jsState.order = (opts && opts.order) ? opts.order : (jsState.initialOrder || 'FREE');
    jsState.merit = (jsState.mode === 'BREAKTHROUGH' && ps && ps.carryMerit > 0) ? Math.max(20, ps.carryMerit) : 20;
    jsState.masterKills = 0;
    jsState.bossKills = 0;
    jsState.expEarned = 0;
    jsState.rewardsClaimed = false;
    jsState.surviveTick = 0;
    jsState.noCombatSec = 0;
    jsState.frameTick = 0;
    jsState.winner = null;
    jsState.oneHitKills = 0;
    jsState.lastTs = 0;
    const total = (jsState.perFaction || 24) * 3;
    const tl = overlayEl.querySelector('#jsTitleLbl');
    if (tl) {
      if (jsState.mode === 'WAR' && wg) tl.textContent = `🏴 ${wg.name} (${total}인)`;
      else if (jsState.mode === 'BREAKTHROUGH') tl.textContent = `⚡ 돌파전 (${total}인)`;
      else tl.textContent = `⚔ 정사대전 (${total}인)`;
    }
    const sb = overlayEl.querySelector('#jsBtnScale');
    if (sb) { sb.style.display = ''; sb.textContent = jsState.perFaction === 24 ? '48인 전환' : '72인 전환'; }
    resultEl.style.display = 'none';
    overlayEl.style.display = 'block';
    document.body.classList.add('jeongsa-active');
    window.__jeongsaActive = true;
    if (window.MuContent && typeof window.MuContent.onEvent === 'function') window.MuContent.onEvent('JEONGSA');
    resizeCanvas();
    spawnUnits(jsState.playerFaction);
    syncOrderButtons();
    syncSkillButtons();
    cancelAnimationFrame(jsState.rafId);
    jsState.rafId = requestAnimationFrame(loop);
  }

  function stopJeongsaTrial() {
    jsState.active = false;
    window.__jeongsaActive = false;
    document.body.classList.remove('jeongsa-active');
    cancelAnimationFrame(jsState.rafId);
    if (overlayEl) overlayEl.style.display = 'none';
  }

  let boardEl = null;
  function closeWarBoard() {
    if (boardEl) boardEl.style.display = 'none';
  }

  function openWarBoard() {
    if (!document.getElementById('jsBoardBtnStyle')) {
      const st = document.createElement('style');
      st.id = 'jsBoardBtnStyle';
      st.textContent = `
        .js-ord-btn { padding:7px 11px;border:1.5px solid #c9a66b;border-radius:6px;background:linear-gradient(180deg,#2f281f,#1a1610);color:#f3e4bd;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap; }
        .js-ord-btn small { font-size:10px;opacity:0.85;margin-left:2px; }
        .js-ord-btn.active { background:linear-gradient(180deg,#2b5c34,#17361d);border-color:#69db7c;color:#d3f9d8; }
        .js-ord-btn:disabled { cursor:not-allowed;color:#adb5bd;border-color:#6c6355;background:linear-gradient(180deg,#25221e,#181512); }
      `;
      document.head.appendChild(st);
    }
    if (!boardEl) {
      boardEl = document.createElement('div');
      boardEl.id = 'jsBoardModal';
      boardEl.style.cssText = 'position:fixed;inset:0;z-index:9950;display:none;background:rgba(0,0,0,0.72);align-items:center;justify-content:center;padding:12px;font-family:"Noto Serif KR",system-ui,sans-serif;';
      document.body.appendChild(boardEl);
    }
    const cfg = (typeof CONFIG !== 'undefined' && CONFIG.JEONGSA) || {};
    const grades = cfg.WAR_GRADES || {};
    const masters = cfg.MASTERS || {};
    const ps = (window.__mumuBridge && typeof window.__mumuBridge.getPlayerState === 'function')
      ? window.__mumuBridge.getPlayerState()
      : { factionKey: detectCurrentFaction(), realmIdx: 0, realmName: '삼류', canBreakthrough: false, stones: 0, warMats: { scrolls: 0, seals: 0, bloodJade: 0 }, jeongsaCooldownUntil: 0 };
    const wm = ps.warMats || { scrolls: 0, seals: 0, bloodJade: 0 };
    const enemyFactions = FACTION_ORDER.filter(fk => fk !== ps.factionKey);
    const cdRem = Math.max(0, Math.ceil(((ps.jeongsaCooldownUntil || 0) - Date.now()) / 1000));
    const cdTxt = cdRem > 0 ? `<span style="color:#ff8787;">재선포 대기 ${Math.floor(cdRem / 60)}:${String(cdRem % 60).padStart(2, '0')}</span>` : '<span style="color:#69db7c;">선포 가능</span>';

    const gradeCards = ['MINOR', 'MAJOR', 'GRAND'].map(gk => {
      const g = grades[gk];
      if (!g) return '';
      const c = g.cost || {};
      const needRealm = (ps.realmIdx || 0) < g.minRealm;
      const lack = (wm.scrolls < (c.scrolls || 0)) || (wm.seals < (c.seals || 0)) || ((ps.stones || 0) < (c.stones || 0)) || (wm.bloodJade < (c.bloodJade || 0));
      const blocked = needRealm || lack || cdRem > 0;
      const costParts = [];
      if (c.scrolls) costParts.push(`전서 조각 ${wm.scrolls}/${c.scrolls}`);
      if (c.seals) costParts.push(`문파 인장 ${wm.seals}/${c.seals}`);
      if (c.stones) costParts.push(`강화석 ${ps.stones || 0}/${c.stones}`);
      if (c.bloodJade) costParts.push(`혈옥 ${wm.bloodJade}/${c.bloodJade}`);
      const btnLabel = needRealm ? `${g.minRealmLabel} 이상` : (cdRem > 0 ? '대기중' : (lack ? '재료 부족' : '선포 & 출진'));
      return `
        <div style="flex:1;min-width:170px;background:rgba(28,22,16,0.94);border:1.5px solid ${g.color};border-radius:8px;padding:10px;text-align:left;">
          <div style="font-size:15px;font-weight:800;color:${g.color};">${g.name} <span style="font-size:11px;color:#adb5bd;">(${g.minRealmLabel}+)</span></div>
          <div style="font-size:11.5px;color:#f3e4bd;margin:4px 0;">보상: <b>${g.rewardLabel}</b> · 수련도 +${(g.bonusExp || 0).toLocaleString()}</div>
          <div style="font-size:11px;color:#ced4da;line-height:1.45;margin-bottom:8px;">${costParts.join('<br>')}</div>
          <button class="js-ord-btn js-declare-btn" data-grade="${gk}" style="width:100%;${blocked ? 'opacity:0.5;' : ''}" ${blocked ? 'disabled' : ''}>${btnLabel}</button>
        </div>
      `;
    }).join('');

    const enemyHtml = enemyFactions.map(fk => {
      const fm = FACTION_META[fk];
      const list = (masters[fk] || []).slice(0, 6).map(m => `<span style="font-size:11px;color:#e9ecef;">[${m.title}] ${m.name}(${m.realm})</span>`).join(' · ');
      return `<div style="margin-top:4px;font-size:11.5px;"><b style="color:${fm.color};">${fm.short} 고수:</b> ${list}</div>`;
    }).join('');

    boardEl.innerHTML = `
      <div style="width:100%;max-width:640px;max-height:92vh;overflow-y:auto;background:rgba(16,13,10,0.97);border:2px solid #e5c687;border-radius:10px;padding:16px 18px;color:#f5e6c8;box-shadow:0 16px 48px rgba(0,0,0,0.8);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="font-size:18px;font-weight:800;color:#ffd43b;">🏴 정사대전 전쟁 선포 게시판</div>
          <button id="jsBoardClose" class="js-ord-btn" style="padding:4px 10px;">닫기</button>
        </div>
        <div style="font-size:12px;background:rgba(36,29,20,0.9);border:1px solid #8c7248;border-radius:6px;padding:8px 10px;margin-bottom:10px;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;">
          <span>현재 경지: <b style="color:#ffd43b;">${ps.realmName}</b></span>
          <span>✉️ 전서 <b>${wm.scrolls}</b> · 📜 인장 <b>${wm.seals}</b> · 🩸 혈옥 <b>${wm.bloodJade}</b> · 💎 강화석 <b>${ps.stones || 0}</b></span>
          <span>${cdTxt}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">${gradeCards}</div>
        <div style="margin-bottom:10px;padding:8px 10px;background:rgba(28,22,16,0.75);border:1px solid #6e5a3b;border-radius:6px;">
          <div style="font-size:12px;color:#ffe066;margin-bottom:5px;font-weight:700;">출진 첫 작전 선택</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[['FREE','자유교전'],['HOLD','관망'],['FOCUS','합공'],['FORMATION','검진']].map(([ok,ol]) =>
              `<button class="js-ord-btn js-init-ord${jsState.initialOrder === ok ? ' active' : ''}" data-init-order="${ok}" style="padding:5px 10px;font-size:11.5px;">${ol}</button>`
            ).join('')}
          </div>
          <div style="margin-top:8px;">${enemyHtml}</div>
        </div>
        <div id="jsBoardMsg" style="font-size:12px;color:#ff8787;min-height:16px;margin-bottom:6px;text-align:center;"></div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button id="jsBoardFreeStart" class="js-ord-btn" style="background:linear-gradient(180deg,#2b5c34,#17361d);border-color:#69db7c;color:#d3f9d8;">
            ${ps.canBreakthrough ? '⚡ 경지 돌파전 입장 (무료)' : '⚔ 정사대전 모의전 입장 (무료)'}
          </button>
        </div>
      </div>
    `;
    boardEl.style.display = 'flex';
    boardEl.querySelector('#jsBoardClose').onclick = closeWarBoard;
    boardEl.querySelectorAll('.js-init-ord').forEach(btn => {
      btn.onclick = () => {
        jsState.initialOrder = btn.dataset.initOrder;
        boardEl.querySelectorAll('.js-init-ord').forEach(b => b.classList.toggle('active', b === btn));
      };
    });
    boardEl.querySelectorAll('.js-declare-btn').forEach(btn => {
      btn.onclick = () => {
        const gk = btn.dataset.grade;
        if (!window.__mumuBridge || typeof window.__mumuBridge.consumeJeongsaMaterials !== 'function') return;
        const res = window.__mumuBridge.consumeJeongsaMaterials(gk);
        if (!res.ok) {
          boardEl.querySelector('#jsBoardMsg').textContent = res.reason || '선포 불가';
          return;
        }
        startJeongsaTrial(ps.factionKey, { warGrade: res.grade, order: jsState.initialOrder });
      };
    });
    boardEl.querySelector('#jsBoardFreeStart').onclick = () => {
      startJeongsaTrial(ps.factionKey, { order: jsState.initialOrder });
    };
  }

  function injectEntryButton() {
    const panel = document.getElementById('topLeftPanel');
    if (!panel || document.getElementById('btnJeongsaTrial')) return;
    if (!document.getElementById('jsEntryBtnStyle')) {
      const st = document.createElement('style');
      st.id = 'jsEntryBtnStyle';
      st.textContent = '.js-entry-btn { margin-top:6px;width:100%;padding:7px 10px;border:1.5px solid #c9a66b;border-radius:5px;background:linear-gradient(180deg,#4a2a24,#2b1512);color:#ffe0b2;font-weight:800;font-size:12px;cursor:pointer;font-family:inherit; } .js-entry-btn:hover { border-color:#ffd43b;filter:brightness(1.1); }';
      document.head.appendChild(st);
    }
    const box = panel.querySelector('.quest-box') || panel;
    const btn = document.createElement('button');
    btn.id = 'btnJeongsaTrial';
    btn.className = 'js-entry-btn';
    btn.textContent = '⚔ 정사대전 게시판';
    btn.addEventListener('click', () => openWarBoard());
    box.appendChild(btn);
  }

  function showTowerResultOverlay(won) {
    const tm = jsState.towerMeta;
    if (!tm) return;
    let rwLine = '';
    if (won && !jsState.rewardsClaimed) {
      jsState.rewardsClaimed = true;
      const cr = (window.MuContent && typeof window.MuContent.onTowerClear === 'function')
        ? window.MuContent.onTowerClear(tm.floor) : null;
      if (tm.isMilestone && window.__mumuBridge && typeof window.__mumuBridge.applyJeongsaReward === 'function') {
        window.__mumuBridge.applyJeongsaReward({ mode: 'FREE', merit: 100, expGain: 0, silverGain: 0, stoneGain: 0, lootCount: 1, lootMinRar: tm.minRar });
      }
      const extra = tm.isMilestone ? ` · 전서+4 · 인장+1 · 확정 장비 1개${tm.floor === 18 ? ' · 혈옥+1' : ''}` : '';
      rwLine = `<div style="margin-top:6px;color:#69db7c;font-size:12.5px;">보상: 은화 +${tm.rewardSilver} · 강화석 +${tm.rewardStones} · 공헌도 +100${extra}${cr && cr.isNewBest ? '<br><b style="color:#ffd43b;">★ 최고 기록 갱신!</b>' : ''}</div>`;
    }
    const hasNext = won && tm.floor < 18 && window.MuContent && typeof window.MuContent.getTowerFloors === 'function';
    resultEl.style.display = 'block';
    resultEl.innerHTML = `
      <div style="font-size:18px;font-weight:800;color:${won ? '#ffd43b' : '#ff8787'};margin-bottom:8px;">
        ${won ? `🏆 ${tm.floor}층 돌파! (${tm.name} 격파)` : `💀 ${tm.floor}층 도전 실패`}
      </div>
      <div style="font-size:13px;line-height:1.6;margin-bottom:12px;">
        상대: <b style="color:${FACTION_META[tm.factionKey].color};">[${tm.title}] ${tm.name}</b> (${tm.realm}) · 경과 ${formatTime(jsState.elapsed)}
        ${rwLine}
      </div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
        ${hasNext ? `<button id="jsBtnTowerNext" class="js-ord-btn" style="background:#2b5c34;border-color:#69db7c;color:#d3f9d8;">다음 층 (${tm.floor + 1}층)</button>` : ''}
        <button id="jsBtnTowerRetry" class="js-ord-btn">다시 도전</button>
        <button id="jsBtnTowerExit" class="js-ord-btn">나가기</button>
      </div>
    `;
    const nb = resultEl.querySelector('#jsBtnTowerNext');
    if (nb) nb.onclick = () => {
      const nextMeta = window.MuContent.getTowerFloors()[tm.floor];
      if (nextMeta) startTowerFloor(nextMeta.floor, nextMeta);
    };
    resultEl.querySelector('#jsBtnTowerRetry').onclick = () => startTowerFloor(tm.floor, tm);
    resultEl.querySelector('#jsBtnTowerExit').onclick = () => { stopJeongsaTrial(); if (window.MuContent) window.MuContent.open('tower'); };
  }

  function startTowerFloor(floorNum, floorMeta) {
    buildUI();
    loadAssets();
    closeWarBoard();
    const ps = (window.__mumuBridge && typeof window.__mumuBridge.getPlayerState === 'function')
      ? window.__mumuBridge.getPlayerState() : null;
    jsState.playerFaction = (ps && ps.factionKey) || detectCurrentFaction();
    jsState.mode = 'TOWER';
    jsState.warGrade = null;
    jsState.towerMeta = { ...floorMeta, floor: floorNum };
    jsState.active = true;
    jsState.elapsed = 0;
    jsState.arenaRadius = 560;
    jsState.order = 'FREE';
    jsState.merit = 20;
    jsState.masterKills = 0;
    jsState.bossKills = 0;
    jsState.expEarned = 0;
    jsState.rewardsClaimed = false;
    jsState.surviveTick = 0;
    jsState.noCombatSec = 0;
    jsState.frameTick = 0;
    jsState.winner = null;
    jsState.oneHitKills = 0;
    jsState.lastTs = 0;
    jsState.units = [];
    jsState.slashes = [];
    jsState.floats = [];
    jsState.waves = [];
    jsState.effects = [];
    jsState.telegraphs = [];
    jsState.focusTarget = null;

    const pUnit = {
      id: 'tower_player', faction: jsState.playerFaction, name: '나(주인공)',
      title: '', skillName: '', realmLabel: '', style: '', aura: 1, isNamedMaster: false,
      tier: 1, isPlayer: true, role: 'CHARGE', x: 0, y: 120, vx: 0, vy: 0, angle: -Math.PI / 2,
      hp: 1000, maxHp: 1000, alive: true, atkCd: 0, cdQ: 0, cdE: 0, cdF: 0, cdV: 0, cdDash: 0,
      hitFlash: 0, stagger: 0, walkPhase: 0, attackedByPlayer: false
    };
    const bHp = Math.round(780 * (floorMeta.hpMult || 1));
    const bFac = (floorMeta.factionKey === jsState.playerFaction)
      ? (jsState.playerFaction === 'SAPA' ? 'CHEONMA' : 'SAPA')
      : floorMeta.factionKey;
    const bUnit = {
      id: 'tower_boss', faction: bFac, spriteFaction: floorMeta.factionKey, name: floorMeta.name,
      title: floorMeta.title, skillName: floorMeta.skill, realmLabel: floorMeta.realm,
      style: floorMeta.style || '', aura: floorMeta.aura || 2, isNamedMaster: true,
      tier: Math.max(1, floorMeta.tier || 1), isPlayer: false, role: 'CHARGE',
      x: 0, y: -140, vx: 0, vy: 0, angle: Math.PI / 2,
      hp: bHp, maxHp: bHp, alive: true, atkCd: 0.7, cdQ: 3.5, cdE: 6.0, cdF: 5.0, cdV: 11.0, cdDash: 0,
      hitFlash: 0, stagger: 0, walkPhase: 0, attackedByPlayer: true
    };
    jsState.units.push(pUnit, bUnit);
    jsState.playerUnit = pUnit;
    if (window.MuContent && typeof window.MuContent.onMasterSeen === 'function') {
      window.MuContent.onMasterSeen(floorMeta.name);
    }

    const tl = overlayEl.querySelector('#jsTitleLbl');
    if (tl) tl.textContent = `🏯 연환전 ${floorNum}층`;
    const sb = overlayEl.querySelector('#jsBtnScale');
    if (sb) sb.style.display = 'none';
    resultEl.style.display = 'none';
    overlayEl.style.display = 'block';
    document.body.classList.add('jeongsa-active');
    window.__jeongsaActive = true;
    resizeCanvas();
    syncOrderButtons();
    syncSkillButtons();
    addFloat(bUnit.x, bUnit.y - 72, `[${floorMeta.title}] ${floorMeta.name} 등장!`, FACTION_META[floorMeta.factionKey].color, 16);
    cancelAnimationFrame(jsState.rafId);
    jsState.rafId = requestAnimationFrame(loop);
  }

  window.__jeongsaAction = function (code) {
    if (!jsState.active) return;
    if (code === 'ATK') performPlayerAttack();
    else if (code === 'DASH') performPlayerDash();
    else if (code === 'Q' || code === 'E' || code === 'F' || code === 'V') castUnitSkill(jsState.playerUnit, code);
  };
  window.startJeongsaTrial = startJeongsaTrial;
  window.stopJeongsaTrial = stopJeongsaTrial;
  window.openJeongsaBoard = openWarBoard;
  window.startTowerFloor = startTowerFloor;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectEntryButton);
  } else {
    injectEntryButton();
  }
})();
