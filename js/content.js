/* 강호초출 추가 컨텐츠 1순위: 무림 명인록(도감) · 현상수배 · 일일 수련 과제 */
(() => {
  'use strict';

  const STORAGE_KEY = 'mu_content_v1';
  const FACTION_META = {
    JEONGPA: { short: '정파', name: '정파·무림맹', color: '#4dabf7' },
    SAPA:    { short: '사파', name: '사파·흑호채', color: '#51cf66' },
    CHEONMA: { short: '마교', name: '천마신교',    color: '#ff6b6b' }
  };
  const FACTION_ORDER = ['JEONGPA', 'SAPA', 'CHEONMA'];

  const DAILY_SPECS = [
    { key: 'kills',    title: '토벌 수련', desc: '야수·적 30마리 처치',      target: 30, rewardLabel: '은화 +120 · 전서 조각 +3', reward: { silver: 120, scrolls: 3 } },
    { key: 'enhances', title: '병기 연마', desc: '장비 강화 또는 재련 1회',  target: 1,  rewardLabel: '강화석 +2 · 은화 +80',     reward: { stones: 2, silver: 80 } },
    { key: 'jeongsa',  title: '정사 실전', desc: '정사대전 1회 참전',         target: 1,  rewardLabel: '문파 인장 +1 · 전서 +3 · 단약 +2', reward: { seals: 1, scrolls: 3, potions: 2 } }
  ];
  const DAILY_BONUS = { silver: 200, stones: 3, scrolls: 5, seals: 1 };

  const SECT_RANKS = [
    { idx: 0, rep: 0,    name: '수련생',   topNames: null,                                                  hp: 0,   atk: 0,  crit: 0,    rewardLabel: '기본 신분',                                         reward: null },
    { idx: 1, rep: 120,  name: '정식제자', topNames: null,                                                  hp: 40,  atk: 6,  crit: 0,    rewardLabel: '은화 +150 · 전서 +3',                               reward: { silver: 150, scrolls: 3 } },
    { idx: 2, rep: 350,  name: '호법',     topNames: null,                                                  hp: 90,  atk: 14, crit: 0.01, rewardLabel: '은화 +280 · 강화석 +3 · 인장 +1',                   reward: { silver: 280, stones: 3, seals: 1 } },
    { idx: 3, rep: 750,  name: '장로',     topNames: null,                                                  hp: 160, atk: 24, crit: 0.02, rewardLabel: '은화 +450 · 강화석 +5 · 전서 +8 · 인장 +1',         reward: { silver: 450, stones: 5, scrolls: 8, seals: 1 } },
    { idx: 4, rep: 1400, name: '대장로',   topNames: null,                                                  hp: 260, atk: 38, crit: 0.03, rewardLabel: '은화 +700 · 강화석 +8 · 인장 +2',                   reward: { silver: 700, stones: 8, seals: 2 } },
    { idx: 5, rep: 2400, name: '부맹주',   topNames: { JEONGPA: '부맹주', SAPA: '부련주', CHEONMA: '부교주' }, hp: 400, atk: 56, crit: 0.05, rewardLabel: '은화 +1,200 · 강화석 +12 · 인장 +3 · 혈옥 +1', reward: { silver: 1200, stones: 12, seals: 3, bloodJade: 1 } }
  ];

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function freshDaily() {
    return {
      dateKey: todayKey(),
      kills: 0,
      enhances: 0,
      jeongsa: 0,
      claimed: { kills: false, enhances: false, jeongsa: false },
      bonusClaimed: false
    };
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {};
  }

  function saveLocal(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (_) {}
  }

  const state = {
    codex: {},
    bounty: null,
    daily: freshDaily(),
    sectRep: 0,
    claimedRanks: {},
    towerBest: 0,
    fateQuest: null,
    activeTab: 'daily'
  };

  function hydrate() {
    const local = loadLocal();
    const bridgeData = (window.__mumuBridge && typeof window.__mumuBridge.getContentData === 'function')
      ? window.__mumuBridge.getContentData() : null;
    const src = (bridgeData && (bridgeData.codex || bridgeData.daily || bridgeData.bounty || typeof bridgeData.sectRep === 'number')) ? bridgeData : local;
    state.codex = (src && src.codex && typeof src.codex === 'object') ? { ...src.codex } : {};
    if (src && src.daily && src.daily.dateKey === todayKey()) {
      state.daily = {
        ...freshDaily(),
        ...src.daily,
        claimed: { kills: false, enhances: false, jeongsa: false, ...(src.daily.claimed || {}) }
      };
    } else {
      state.daily = freshDaily();
    }
    state.bounty = (src && src.bounty && src.bounty.targetName) ? { ...src.bounty } : null;
    state.sectRep = Math.max(0, Math.floor((src && src.sectRep) || 0));
    state.claimedRanks = (src && src.claimedRanks && typeof src.claimedRanks === 'object') ? { ...src.claimedRanks } : {};
    state.towerBest = Math.max(0, Math.min(18, Math.floor((src && src.towerBest) || 0)));
    state.fateQuest = (src && src.fateQuest && src.fateQuest.title) ? { ...src.fateQuest } : null;
    if (!state.bounty) rollBounty(false);
    persist();
  }

  function persist() {
    const payload = {
      codex: state.codex,
      bounty: state.bounty,
      daily: state.daily,
      sectRep: state.sectRep,
      claimedRanks: state.claimedRanks,
      towerBest: state.towerBest,
      fateQuest: state.fateQuest
    };
    saveLocal(payload);
    if (window.__mumuBridge && typeof window.__mumuBridge.syncContentData === 'function') {
      window.__mumuBridge.syncContentData(payload);
    }
    updateEntryBadge();
  }

  function ensureDailyFresh() {
    if (!state.daily || state.daily.dateKey !== todayKey()) {
      state.daily = freshDaily();
      persist();
    }
  }

  function getMastersByFaction() {
    return (typeof CONFIG !== 'undefined' && CONFIG.JEONGSA && CONFIG.JEONGSA.MASTERS) || {};
  }

  function getCurrentFactionKey() {
    if (window.__mumuBridge && typeof window.__mumuBridge.getPlayerState === 'function') {
      return window.__mumuBridge.getPlayerState().factionKey || 'JEONGPA';
    }
    return 'JEONGPA';
  }

  function rollBounty(shouldPersist = true) {
    const masters = getMastersByFaction();
    const myFac = getCurrentFactionKey();
    const pool = [];
    for (const fk of FACTION_ORDER) {
      if (fk === myFac) continue;
      for (const m of (masters[fk] || [])) {
        pool.push({ ...m, factionKey: fk });
      }
    }
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const high = pick.tier >= 2;
    const mid = pick.tier === 1;
    state.bounty = {
      id: 'b_' + Date.now(),
      targetName: pick.name,
      targetTitle: pick.title,
      targetRealm: pick.realm,
      factionKey: pick.factionKey,
      rewardSilver: high ? 320 : (mid ? 200 : 140),
      rewardStones: high ? 4 : (mid ? 2 : 1),
      rewardScrolls: high ? 8 : (mid ? 5 : 3),
      rewardSeals: high ? 2 : 1,
      completed: false,
      claimed: false
    };
    if (shouldPersist) persist();
    return state.bounty;
  }

  function getRankTitle(r) {
    if (!r) return '수련생';
    if (r.topNames) {
      const fk = getCurrentFactionKey();
      return r.topNames[fk] || r.name;
    }
    return r.name;
  }

  function getSectRankInfo() {
    let cur = SECT_RANKS[0];
    let next = null;
    for (let i = 0; i < SECT_RANKS.length; i++) {
      if (state.sectRep >= SECT_RANKS[i].rep) {
        cur = SECT_RANKS[i];
        next = SECT_RANKS[i + 1] || null;
      }
    }
    return {
      rep: state.sectRep,
      cur,
      curTitle: getRankTitle(cur),
      next,
      nextTitle: next ? getRankTitle(next) : null
    };
  }

  function getTowerFloors() {
    const masters = getMastersByFaction();
    const list = [];
    for (const fk of FACTION_ORDER) {
      for (const m of (masters[fk] || [])) {
        list.push({ ...m, factionKey: fk });
      }
    }
    const order = { '성장형': 0, '절정': 1, '초절정': 2, '화경': 3, '현경': 4, '생사경': 5 };
    list.sort((a, b) => (order[a.realm] ?? 0) - (order[b.realm] ?? 0) || a.tier - b.tier);
    return list.map((m, idx) => {
      const floor = idx + 1;
      const isMilestone = (floor % 3 === 0);
      const minRar = floor >= 15 ? 4 : (floor >= 9 ? 3 : 2);
      return {
        floor,
        ...m,
        isMilestone,
        minRar,
        hpMult: 1 + idx * 0.14,
        rewardSilver: 80 + floor * 25,
        rewardStones: isMilestone ? Math.min(6, 1 + Math.floor(floor / 3)) : 1
      };
    });
  }

  function getBonusStats() {
    let seenCount = 0;
    let killUnique = 0;
    for (const entry of Object.values(state.codex || {})) {
      if (entry && entry.seen > 0) seenCount++;
      if (entry && entry.kills > 0) killUnique++;
    }
    const ri = getSectRankInfo();
    return {
      seenCount,
      killUnique,
      rankTitle: ri.curTitle,
      hp: seenCount * 10 + (ri.cur.hp || 0),
      atk: killUnique * 3 + (ri.cur.atk || 0),
      crit: Math.floor(killUnique / 3) * 0.01 + (ri.cur.crit || 0)
    };
  }

  function grantReward(rw) {
    if (window.__mumuBridge && typeof window.__mumuBridge.grantContentReward === 'function') {
      window.__mumuBridge.grantContentReward(rw);
    }
  }

  function hasClaimable() {
    ensureDailyFresh();
    if (state.bounty && state.bounty.completed && !state.bounty.claimed) return true;
    for (const sp of DAILY_SPECS) {
      if ((state.daily[sp.key] || 0) >= sp.target && !state.daily.claimed[sp.key]) return true;
    }
    const allDone = DAILY_SPECS.every(sp => (state.daily[sp.key] || 0) >= sp.target);
    if (allDone && !state.daily.bonusClaimed) return true;
    for (const r of SECT_RANKS) {
      if (r.reward && state.sectRep >= r.rep && !state.claimedRanks[r.idx]) return true;
    }
    return false;
  }

  function addRep(amount) {
    if (!amount) return;
    state.sectRep = Math.max(0, (state.sectRep || 0) + amount);
  }

  let killsSinceFate = 0;
  let lastFateAt = 0;

  function assignFateQuest(q) {
    state.fateQuest = {
      title: q.title,
      desc: q.desc,
      eventType: q.eventType,
      target: q.target,
      cur: 0,
      rewardLabel: q.rewardLabel,
      reward: q.reward || {},
      rep: q.rep || 0,
      done: false
    };
    persist();
    updateFateTracker();
  }

  function claimFateQuest() {
    const fq = state.fateQuest;
    if (!fq || !fq.done) return false;
    if (fq.rep) addRep(fq.rep);
    grantReward(fq.reward || {});
    state.fateQuest = null;
    persist();
    updateFateTracker();
    return true;
  }

  function updateFateTracker() {
    const panel = document.getElementById('topLeftPanel');
    if (!panel) return;
    let el = document.getElementById('btnFateQuestTracker');
    const fq = state.fateQuest;
    if (!fq) {
      if (el) el.style.display = 'none';
      return;
    }
    if (!el) {
      el = document.createElement('button');
      el.id = 'btnFateQuestTracker';
      el.className = 'mc-entry-btn';
      el.style.cssText += 'border-color:#ffd43b;background:linear-gradient(180deg,#3d2e14,#21180a);color:#fff3bf;font-size:11.5px;text-align:left;line-height:1.35;';
      el.addEventListener('click', () => {
        if (state.fateQuest && state.fateQuest.done) {
          claimFateQuest();
        }
      });
      const box = panel.querySelector('.quest-box') || panel;
      box.appendChild(el);
    }
    el.style.display = 'block';
    if (fq.done) {
      el.style.borderColor = '#69db7c';
      el.innerHTML = `🎁 <b>기연 완료: ${fq.title}</b><br><span style="color:#69db7c;font-size:10.5px;">터치하여 보상 수령 (${fq.rewardLabel})</span>`;
    } else {
      el.style.borderColor = '#ffd43b';
      el.innerHTML = `✨ <b>기연: ${fq.title} (${fq.cur}/${fq.target})</b><br><span style="color:#ffe066;font-size:10.5px;">${fq.desc}</span>`;
    }
  }

  function onEvent(type) {
    ensureDailyFresh();
    if (state.fateQuest && !state.fateQuest.done && state.fateQuest.eventType === type) {
      state.fateQuest.cur = Math.min(state.fateQuest.target, (state.fateQuest.cur || 0) + 1);
      if (state.fateQuest.cur >= state.fateQuest.target) state.fateQuest.done = true;
    }
    if (type === 'KILL') {
      state.daily.kills = (state.daily.kills || 0) + 1;
      addRep(2);
      if (!window.__jeongsaActive && !fateOpen && !state.fateQuest) {
        killsSinceFate++;
        const now = Date.now();
        if (now - lastFateAt >= 20000 && (killsSinceFate >= 25 || (killsSinceFate >= 12 && Math.random() < 0.18))) {
          killsSinceFate = 0;
          lastFateAt = now;
          triggerFateEvent();
        }
      }
    }
    else if (type === 'ENHANCE') { state.daily.enhances = (state.daily.enhances || 0) + 1; addRep(15); }
    else if (type === 'JEONGSA') { state.daily.jeongsa = (state.daily.jeongsa || 0) + 1; addRep(60); }
    persist();
    updateFateTracker();
  }

  function onMasterSeen(name) {
    if (!name) return;
    if (!state.codex[name]) state.codex[name] = { seen: 0, kills: 0 };
    state.codex[name].seen = (state.codex[name].seen || 0) + 1;
    persist();
  }

  function onMasterKilled(name) {
    if (!name) return;
    if (!state.codex[name]) state.codex[name] = { seen: 1, kills: 0 };
    state.codex[name].kills = (state.codex[name].kills || 0) + 1;
    addRep(80);
    if (state.bounty && !state.bounty.completed && state.bounty.targetName === name) {
      state.bounty.completed = true;
    }
    persist();
  }

  function onTowerClear(floorNum) {
    const f = Math.max(1, Math.min(18, Math.floor(floorNum || 1)));
    const floors = getTowerFloors();
    const meta = floors[f - 1];
    if (!meta) return null;
    const isNewBest = f > (state.towerBest || 0);
    if (isNewBest) state.towerBest = f;
    addRep(100);
    const rw = { silver: meta.rewardSilver, stones: meta.rewardStones };
    if (meta.isMilestone) {
      rw.scrolls = 4;
      rw.seals = 1;
      if (f === 18) rw.bloodJade = 1;
    }
    grantReward(rw);
    persist();
    return { isNewBest, meta, rw };
  }

  function claimRankReward(idx) {
    const r = SECT_RANKS.find(x => x.idx === idx);
    if (!r || !r.reward || state.sectRep < r.rep || state.claimedRanks[r.idx]) return false;
    state.claimedRanks[r.idx] = true;
    grantReward(r.reward);
    persist();
    renderModal();
    return true;
  }

  function claimDaily(key) {
    ensureDailyFresh();
    const sp = DAILY_SPECS.find(s => s.key === key);
    if (!sp || (state.daily[key] || 0) < sp.target || state.daily.claimed[key]) return false;
    state.daily.claimed[key] = true;
    addRep(40);
    grantReward(sp.reward);
    persist();
    renderModal();
    return true;
  }

  function claimDailyBonus() {
    ensureDailyFresh();
    const allDone = DAILY_SPECS.every(sp => (state.daily[sp.key] || 0) >= sp.target);
    if (!allDone || state.daily.bonusClaimed) return false;
    state.daily.bonusClaimed = true;
    addRep(80);
    grantReward(DAILY_BONUS);
    persist();
    renderModal();
    return true;
  }

  function claimBounty() {
    if (!state.bounty || !state.bounty.completed || state.bounty.claimed) return false;
    state.bounty.claimed = true;
    addRep(120);
    grantReward({
      silver: state.bounty.rewardSilver,
      stones: state.bounty.rewardStones,
      scrolls: state.bounty.rewardScrolls,
      seals: state.bounty.rewardSeals
    });
    rollBounty(true);
    renderModal();
    return true;
  }

  let modalEl = null;
  function ensureStyles() {
    if (document.getElementById('muContentStyle')) return;
    const st = document.createElement('style');
    st.id = 'muContentStyle';
    st.textContent = `
      .mc-btn { width:auto !important;flex:0 0 auto;padding:6px 12px;border:1.5px solid #c9a66b;border-radius:6px;background:linear-gradient(180deg,#2f281f,#1a1610);color:#f3e4bd;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap; }
      .mc-btn.active { background:linear-gradient(180deg,#2b5c34,#17361d);border-color:#69db7c;color:#d3f9d8; }
      .mc-btn.claim { background:linear-gradient(180deg,#c98a1c,#8a5a08);border-color:#ffe066;color:#fff; }
      .mc-btn:disabled { opacity:0.5;cursor:not-allowed; }
      .mc-entry-btn { margin-top:5px;width:100%;padding:6px 10px;border:1.5px solid #8c7248;border-radius:5px;background:linear-gradient(180deg,#2c2419,#1a150e);color:#f3e4bd;font-weight:800;font-size:12px;cursor:pointer;font-family:inherit;position:relative; }
      .mc-entry-btn:hover { border-color:#ffd43b;filter:brightness(1.1); }
      .mc-dot { position:absolute;top:-4px;right:-4px;width:10px;height:10px;border-radius:50%;background:#ff4d4f;border:1.5px solid #fff;display:none; }
      .mc-card { background:rgba(28,22,16,0.92);border:1px solid #6e5a3b;border-radius:7px;padding:10px;margin-bottom:8px; }
      .mc-grid { display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px; }
    `;
    document.head.appendChild(st);
  }

  function updateEntryBadge() {
    const dot = document.getElementById('mcClaimDot');
    if (dot) dot.style.display = hasClaimable() ? 'block' : 'none';
  }

  function closeModal() {
    if (modalEl) modalEl.style.display = 'none';
  }

  function renderModal() {
    ensureStyles();
    ensureDailyFresh();
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'muContentModal';
      modalEl.style.cssText = 'position:fixed;inset:0;z-index:9960;display:none;background:rgba(0,0,0,0.74);align-items:center;justify-content:center;padding:12px;font-family:"Noto Serif KR",system-ui,sans-serif;';
      document.body.appendChild(modalEl);
    }
    const bs = getBonusStats();
    let bodyHtml = '';

    if (state.activeTab === 'daily') {
      const allDone = DAILY_SPECS.every(sp => (state.daily[sp.key] || 0) >= sp.target);
      const rows = DAILY_SPECS.map(sp => {
        const cur = Math.min(sp.target, state.daily[sp.key] || 0);
        const done = cur >= sp.target;
        const cl = !!state.daily.claimed[sp.key];
        const btn = cl ? `<button class="mc-btn" disabled>수령 완료</button>`
          : (done ? `<button class="mc-btn claim" data-claim-daily="${sp.key}">보상 수령</button>` : `<button class="mc-btn" disabled>${cur}/${sp.target}</button>`);
        return `
          <div class="mc-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;border-color:${done && !cl ? '#ffd43b' : '#6e5a3b'};">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:#ffe066;">${sp.title} <span style="font-size:11px;color:#adb5bd;">(${cur}/${sp.target})</span></div>
              <div style="font-size:11.5px;color:#e9ecef;">${sp.desc}</div>
              <div style="font-size:11px;color:#74c0fc;margin-top:2px;">보상: ${sp.rewardLabel}</div>
            </div>
            ${btn}
          </div>`;
      }).join('');
      const bBtn = state.daily.bonusClaimed ? `<button class="mc-btn" disabled>수령 완료</button>`
        : (allDone ? `<button class="mc-btn claim" id="mcClaimDailyBonus">보급 상자 열기</button>` : `<button class="mc-btn" disabled>3종 완료 시 개방</button>`);
      bodyHtml = `
        <div style="font-size:11.5px;color:#adb5bd;margin-bottom:8px;">일일 초기화 기준: ${state.daily.dateKey} · 정사대전 전쟁 선포 재료를 꾸준히 모을 수 있습니다.</div>
        ${rows}
        <div class="mc-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;border-color:${allDone && !state.daily.bonusClaimed ? '#69db7c' : '#8c7248'};background:rgba(24,36,24,0.65);">
          <div>
            <div style="font-size:13.5px;font-weight:800;color:#69db7c;">🎁 일일 보급 상자 (3종 완료)</div>
            <div style="font-size:11.5px;color:#f3e4bd;">전서 조각 +5 · 문파 인장 +1 · 강화석 +3 · 은화 +200</div>
          </div>
          ${bBtn}
        </div>`;
    } else if (state.activeTab === 'bounty') {
      const b = state.bounty || rollBounty(false);
      const fm = FACTION_META[b.factionKey] || FACTION_META.SAPA;
      bodyHtml = `
        <div class="mc-card" style="border-color:${b.completed ? '#ffd43b' : fm.color};text-align:center;padding:16px;">
          <div style="font-size:12px;color:#adb5bd;margin-bottom:4px;">표국 특급 현상수배</div>
          <div style="font-size:19px;font-weight:800;color:${fm.color};">[${b.targetTitle}] ${b.targetName}</div>
          <div style="font-size:12px;color:#e9ecef;margin:4px 0 10px;">소속: ${fm.name} · 경지: ${b.targetRealm} (정사대전 등장)</div>
          <div style="font-size:12.5px;color:#ffe066;margin-bottom:12px;">
            보상: 은화 +${b.rewardSilver} · 강화석 +${b.rewardStones} · 전서 조각 +${b.rewardScrolls} · 문파 인장 +${b.rewardSeals}
          </div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            ${b.completed
              ? `<button class="mc-btn claim" id="mcClaimBounty">🎁 수배 보상 수령</button>`
              : `<button class="mc-btn" id="mcGoJeongsa">⚔ 정사대전 게시판 이동</button>`}
            <button class="mc-btn" id="mcRerollBounty">다른 수배 갱신</button>
          </div>
        </div>`;
    } else if (state.activeTab === 'rank') {
      const ri = getSectRankInfo();
      const rows = SECT_RANKS.map(r => {
        const title = getRankTitle(r);
        const unlocked = state.sectRep >= r.rep;
        const isCur = ri.cur.idx === r.idx;
        const claimed = !!state.claimedRanks[r.idx];
        const btn = !r.reward ? `<button class="mc-btn" disabled>${isCur ? '현재 관직' : '기본'}</button>`
          : (claimed ? `<button class="mc-btn" disabled>수령 완료</button>`
            : (unlocked ? `<button class="mc-btn claim" data-claim-rank="${r.idx}">봉록 수령</button>`
              : `<button class="mc-btn" disabled>${r.rep.toLocaleString()} 필요</button>`));
        return `
          <div class="mc-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;border-color:${isCur ? '#ffd43b' : (unlocked ? '#69db7c' : '#495057')};">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:${isCur ? '#ffd43b' : (unlocked ? '#69db7c' : '#ced4da')};">${title} ${isCur ? '<span style="font-size:11px;color:#ffe066;">(현재)</span>' : ''}</div>
              <div style="font-size:11px;color:#adb5bd;">공헌도 ${r.rep.toLocaleString()} · 기혈 +${r.hp} · 위력 +${r.atk} · 회심 +${Math.round(r.crit * 100)}%</div>
              <div style="font-size:11px;color:#74c0fc;">봉록: ${r.rewardLabel}</div>
            </div>
            ${btn}
          </div>`;
      }).join('');
      const nextTxt = ri.next ? `다음 승급 [${ri.nextTitle}]까지 ${(ri.next.rep - ri.rep).toLocaleString()} 공헌도` : '최고 관직 달성!';
      bodyHtml = `
        <div class="mc-card" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:12px;">
          <span>현재 관직: <b style="color:#ffd43b;">${ri.curTitle}</b> · 누적 공헌도 <b>${ri.rep.toLocaleString()}</b></span>
          <span style="color:#74c0fc;">${nextTxt}</span>
        </div>
        ${rows}`;
    } else if (state.activeTab === 'tower') {
      const floors = getTowerFloors();
      const nextFloor = Math.min(18, (state.towerBest || 0) + 1);
      const cards = floors.map(fl => {
        const fm = FACTION_META[fl.factionKey] || FACTION_META.JEONGPA;
        const cleared = fl.floor <= (state.towerBest || 0);
        const isNext = fl.floor === nextFloor;
        const msTag = fl.isMilestone ? ` · <b style="color:#ffd43b;">★돌파보상</b>` : '';
        return `
          <div class="mc-card" style="margin:0;border-color:${isNext ? '#ffd43b' : (cleared ? '#69db7c' : (fl.isMilestone ? '#ffa94d' : '#495057'))};opacity:${cleared || isNext ? 1 : 0.72};">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:12px;font-weight:800;color:${fm.color};">${fl.floor}층 · ${fl.name}</span>
              <span style="font-size:10px;color:#adb5bd;">${cleared ? '✓클리어' : fl.realm}</span>
            </div>
            <div style="font-size:10.5px;color:#ced4da;margin:2px 0 4px;">[${fl.title}] · ${fl.skill}${msTag}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
              <span style="font-size:10px;color:#74c0fc;">은화+${fl.rewardSilver}·강화+${fl.rewardStones}</span>
              <button class="mc-btn${isNext ? ' claim' : ''}" data-tower-floor="${fl.floor}" style="padding:3px 8px;font-size:10.5px;">${cleared ? '재도전' : '출진'}</button>
            </div>
          </div>`;
      }).join('');
      bodyHtml = `
        <div class="mc-card" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:12px;">
          <span>최고 기록: <b style="color:#ffd43b;">${state.towerBest || 0}/18층</b></span>
          <span style="color:#69db7c;">3·6·9·12·15·18층: 전서+4 · 인장+1 · 확정 장비${state.towerBest < 18 ? ' (18층 혈옥+1)' : ''}</span>
        </div>
        <div class="mc-grid">${cards}</div>`;
    } else {
      const masters = getMastersByFaction();
      const cards = [];
      for (const fk of FACTION_ORDER) {
        const fm = FACTION_META[fk];
        for (const m of (masters[fk] || [])) {
          const rec = state.codex[m.name] || { seen: 0, kills: 0 };
          const killed = rec.kills > 0;
          const seen = rec.seen > 0;
          cards.push(`
            <div class="mc-card" style="margin:0;border-color:${killed ? '#ffd43b' : (seen ? fm.color : '#495057')};opacity:${seen || killed ? 1 : 0.62};">
              <div style="font-size:12.5px;font-weight:800;color:${fm.color};">[${m.title}] ${m.name}</div>
              <div style="font-size:10.5px;color:#adb5bd;">${fm.short} · ${m.realm} · ${m.skill}</div>
              <div style="font-size:11px;margin-top:3px;color:${killed ? '#ffe066' : '#ced4da'};">
                ${killed ? `★ 격파 ${rec.kills}회` : (seen ? '조우 완료' : '미조우')}
              </div>
            </div>`);
        }
      }
      bodyHtml = `
        <div class="mc-card" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:12px;">
          <span>관직: <b style="color:#ffd43b;">${bs.rankTitle}</b> · 조우 <b>${bs.seenCount}/18</b> · 격파 <b>${bs.killUnique}/18</b></span>
          <span style="color:#69db7c;">통합 보너스: 기혈 +${bs.hp} · 위력 +${bs.atk} · 회심 +${Math.round(bs.crit * 100)}%</span>
        </div>
        <div class="mc-grid">${cards.join('')}</div>`;
    }

    modalEl.innerHTML = `
      <div style="width:100%;max-width:680px;max-height:92vh;overflow-y:auto;background:rgba(16,13,10,0.97);border:2px solid #e5c687;border-radius:10px;padding:15px 17px;color:#f5e6c8;box-shadow:0 16px 48px rgba(0,0,0,0.82);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="font-size:17px;font-weight:800;color:#ffd43b;">📜 수련 · 관직 · 연환전 · 명인록</div>
          <button id="mcCloseBtn" class="mc-btn">닫기</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          <button class="mc-btn${state.activeTab === 'daily' ? ' active' : ''}" data-tab="daily">일일 과제</button>
          <button class="mc-btn${state.activeTab === 'bounty' ? ' active' : ''}" data-tab="bounty">현상수배</button>
          <button class="mc-btn${state.activeTab === 'rank' ? ' active' : ''}" data-tab="rank">문파 관직</button>
          <button class="mc-btn${state.activeTab === 'tower' ? ' active' : ''}" data-tab="tower">연환전 (${state.towerBest || 0}/18)</button>
          <button class="mc-btn${state.activeTab === 'codex' ? ' active' : ''}" data-tab="codex">명인록 (${bs.killUnique}/18)</button>
        </div>
        ${bodyHtml}
      </div>`;
    modalEl.style.display = 'flex';
    modalEl.querySelector('#mcCloseBtn').onclick = closeModal;
    modalEl.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = () => { state.activeTab = btn.dataset.tab; renderModal(); };
    });
    modalEl.querySelectorAll('[data-claim-daily]').forEach(btn => {
      btn.onclick = () => claimDaily(btn.dataset.claimDaily);
    });
    modalEl.querySelectorAll('[data-claim-rank]').forEach(btn => {
      btn.onclick = () => claimRankReward(Number(btn.dataset.claimRank));
    });
    modalEl.querySelectorAll('[data-tower-floor]').forEach(btn => {
      btn.onclick = () => {
        const flNum = Number(btn.dataset.towerFloor);
        const flMeta = getTowerFloors()[flNum - 1];
        if (!flMeta) return;
        closeModal();
        if (typeof window.startTowerFloor === 'function') window.startTowerFloor(flNum, flMeta);
      };
    });
    const cb = modalEl.querySelector('#mcClaimDailyBonus');
    if (cb) cb.onclick = claimDailyBonus;
    const cbt = modalEl.querySelector('#mcClaimBounty');
    if (cbt) cbt.onclick = claimBounty;
    const rb = modalEl.querySelector('#mcRerollBounty');
    if (rb) rb.onclick = () => { rollBounty(true); renderModal(); };
    const gj = modalEl.querySelector('#mcGoJeongsa');
    if (gj) gj.onclick = () => { closeModal(); if (typeof window.openJeongsaBoard === 'function') window.openJeongsaBoard(); };
  }

  function openContentModal(tab) {
    if (tab) state.activeTab = tab;
    hydrate();
    renderModal();
  }

  function injectEntryButton() {
    ensureStyles();
    const panel = document.getElementById('topLeftPanel');
    if (!panel || document.getElementById('btnMuContent')) return;
    const box = panel.querySelector('.quest-box') || panel;
    const btn = document.createElement('button');
    btn.id = 'btnMuContent';
    btn.className = 'mc-entry-btn';
    btn.innerHTML = '📜 수련 · 관직 · 연환전<span id="mcClaimDot" class="mc-dot"></span>';
    btn.addEventListener('click', () => openContentModal());
    box.appendChild(btn);
    updateEntryBadge();
  }

  const FATE_EVENTS = [
    {
      title: '산중 은거 고수의 시험',
      tag: '기연 퀘스트',
      desc: '백발 노인이 목검을 들어 올리며 말한다. "내 초식을 배우고 싶다면 먼저 숲의 흉수들을 베어 실력을 증명하거라."',
      choices: [
        { label: '시험을 수락한다 [퀘스트: 적 15마리 토벌]', rewardText: '공헌도 +80 · 강화석 +4 · 은화 +260 · 전서 +4', apply() {
          assignFateQuest({ title: '은거 고수의 시험', desc: '적 15마리를 토벌하십시오.', eventType: 'KILL', target: 15, rep: 80, rewardLabel: '강화석+4 · 은화+260 · 전서+4', reward: { stones: 4, silver: 260, scrolls: 4 } });
          return '기연 퀘스트 [은거 고수의 시험]이 좌상단에 추가되었습니다!';
        } },
        { label: '사양하고 단약을 얻는다 (즉시)', rewardText: '단약 +1 · 은화 +50', apply() { grantReward({ potions: 1, silver: 50 }); return '노인이 끄덕이며 작은 단약 한 병을 건넸습니다.'; } }
      ]
    },
    {
      title: '행상인의 붉은 밀서',
      tag: '기연 퀘스트',
      desc: '수상한 보부상이 다급히 매달린다. "협곡이나 비경의 우두머리를 쓰러뜨려 주시오! 숨겨둔 비보를 드리리다."',
      choices: [
        { label: '밀서를 수락한다 [퀘스트: 정예/보스 1마리 처치]', rewardText: '전서 +6 · 인장 +2 · 강화석 +4 · 공헌도 +90', apply() {
          assignFateQuest({ title: '행상인의 밀서', desc: '정예(4티어↑) 또는 보스 1마리를 처치하십시오.', eventType: 'BOSS_KILL', target: 1, rep: 90, rewardLabel: '전서+6 · 인장+2 · 강화석+4', reward: { scrolls: 6, seals: 2, stones: 4 } });
          return '기연 퀘스트 [행상인의 밀서]가 좌상단에 추가되었습니다!';
        } },
        { label: '거절하고 길을 떠난다 (즉시)', rewardText: '은화 +60', apply() { grantReward({ silver: 60 }); return '행상인의 청을 물리치고 발걸음을 재촉했습니다.'; } }
      ]
    },
    {
      title: '고대 비석의 검의(劍意)',
      tag: '기연 퀘스트',
      desc: '이끼 낀 비석에 고대 장인의 병기 연마법이 새겨져 있다. 직접 병기를 다듬으면 비밀이 풀릴 듯하다.',
      choices: [
        { label: '연마법을 따른다 [퀘스트: 장비 강화/재련 1회]', rewardText: '공헌도 +90 · 강화석 +3 · 전서 +5 · 은화 +180', apply() {
          assignFateQuest({ title: '비석의 연마법', desc: '행낭 [강화·상점]에서 강화 또는 재련을 1회 수행하십시오.', eventType: 'ENHANCE', target: 1, rep: 90, rewardLabel: '강화석+3 · 전서+5 · 은화+180', reward: { stones: 3, scrolls: 5, silver: 180 } });
          return '기연 퀘스트 [비석의 연마법]이 좌상단에 추가되었습니다!';
        } },
        { label: '비석 아래서 휴식한다 (즉시)', rewardText: '단약 +2 · 은화 +80', apply() { grantReward({ potions: 2, silver: 80 }); return '맑은 영기 속에서 숨을 고르고 떠났습니다.'; } }
      ]
    },
    {
      title: '혈영 자객의 도전장',
      tag: '기연 퀘스트',
      desc: '나무에 꽂힌 붉은 도전장! "겁쟁이가 아니라면 천하비무대(정사대전/연환전)에서 실력을 보여라!"',
      choices: [
        { label: '도전장을 받는다 [퀘스트: 정사대전 1회 참전]', rewardText: '인장 +2 · 전서 +5 · 은화 +300 · 공헌도 +100', apply() {
          assignFateQuest({ title: '혈영의 도전장', desc: '정사대전 게시판에서 1회 참전하십시오.', eventType: 'JEONGSA', target: 1, rep: 100, rewardLabel: '인장+2 · 전서+5 · 은화+300', reward: { seals: 2, scrolls: 5, silver: 300 } });
          return '기연 퀘스트 [혈영의 도전장]이 좌상단에 추가되었습니다!';
        } },
        { label: '경공으로 자리를 피한다 (즉시)', rewardText: '단약 +1 · 은화 +60', apply() { grantReward({ potions: 1, silver: 60 }); return '도전장을 찢어 버리고 몸을 날려 사라졌습니다.'; } }
      ]
    }
  ];

  let fateOpen = false;
  let fateModalEl = null;

  function closeFateModal() {
    fateOpen = false;
    if (fateModalEl) fateModalEl.style.display = 'none';
  }

  function triggerFateEvent(forceIdx) {
    ensureStyles();
    if (!fateModalEl) {
      fateModalEl = document.createElement('div');
      fateModalEl.id = 'muFateModal';
      fateModalEl.style.cssText = 'position:fixed;inset:0;z-index:9970;display:none;background:rgba(0,0,0,0.72);align-items:center;justify-content:center;padding:12px;font-family:"Noto Serif KR",system-ui,sans-serif;';
      document.body.appendChild(fateModalEl);
    }
    const idx = (typeof forceIdx === 'number' && FATE_EVENTS[forceIdx])
      ? forceIdx : Math.floor(Math.random() * FATE_EVENTS.length);
    const ev = FATE_EVENTS[idx];
    fateOpen = true;
    const btns = ev.choices.map((ch, i) => `
      <button class="mc-btn" data-fate-choice="${i}" style="width:100% !important;text-align:left;padding:9px 12px;display:flex;flex-direction:column;gap:2px;">
        <span style="font-size:13px;color:#ffe066;">${ch.label}</span>
        <span style="font-size:11px;color:#74c0fc;font-weight:400;">보상: ${ch.rewardText}</span>
      </button>
    `).join('');
    fateModalEl.innerHTML = `
      <div style="width:100%;max-width:440px;background:rgba(18,14,10,0.97);border:2px solid #e5c687;border-radius:10px;padding:16px 18px;color:#f5e6c8;box-shadow:0 16px 48px rgba(0,0,0,0.85);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:11.5px;color:#ffd43b;font-weight:800;">✨ 기연 발생 · ${ev.tag}</span>
          <button id="mcFateSkip" class="mc-btn" style="padding:3px 9px;font-size:11px;">넘기기</button>
        </div>
        <div style="font-size:18px;font-weight:800;color:#fff3bf;margin-bottom:6px;">${ev.title}</div>
        <div id="mcFateDesc" style="font-size:13px;line-height:1.6;color:#e9ecef;margin-bottom:12px;">${ev.desc}</div>
        <div id="mcFateChoices" style="display:flex;flex-direction:column;gap:7px;">${btns}</div>
      </div>
    `;
    fateModalEl.style.display = 'flex';
    fateModalEl.querySelector('#mcFateSkip').onclick = closeFateModal;
    fateModalEl.querySelectorAll('[data-fate-choice]').forEach(b => {
      b.onclick = () => {
        const ch = ev.choices[Number(b.dataset.fateChoice)];
        if (!ch) return;
        const msg = ch.apply();
        persist();
        const descEl = fateModalEl.querySelector('#mcFateDesc');
        const chEl = fateModalEl.querySelector('#mcFateChoices');
        if (descEl) descEl.innerHTML = `<b style="color:#69db7c;">${msg}</b>`;
        if (chEl) chEl.innerHTML = `<button id="mcFateOk" class="mc-btn claim" style="width:100% !important;">확인</button>`;
        const okBtn = fateModalEl.querySelector('#mcFateOk');
        if (okBtn) okBtn.onclick = closeFateModal;
      };
    });
    return ev;
  }

  window.MuContent = {
    hydrate,
    onEvent,
    onMasterSeen,
    onMasterKilled,
    onTowerClear,
    triggerFateEvent,
    claimFateQuest,
    getBonusStats,
    getSectRankInfo,
    getTowerFloors,
    getState: () => ({
      codex: state.codex,
      bounty: state.bounty,
      daily: state.daily,
      sectRep: state.sectRep,
      claimedRanks: state.claimedRanks,
      towerBest: state.towerBest,
      fateQuest: state.fateQuest
    }),
    claimDaily,
    claimDailyBonus,
    claimBounty,
    claimRankReward,
    open: openContentModal,
    close: closeModal
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { hydrate(); injectEntryButton(); updateFateTracker(); });
  } else {
    hydrate();
    injectEntryButton();
    updateFateTracker();
  }
})();
