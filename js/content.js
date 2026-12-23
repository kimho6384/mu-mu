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
    activeTab: 'daily'
  };

  function hydrate() {
    const local = loadLocal();
    const bridgeData = (window.__mumuBridge && typeof window.__mumuBridge.getContentData === 'function')
      ? window.__mumuBridge.getContentData() : null;
    const src = (bridgeData && (bridgeData.codex || bridgeData.daily || bridgeData.bounty)) ? bridgeData : local;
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
    if (!state.bounty) rollBounty(false);
    persist();
  }

  function persist() {
    const payload = { codex: state.codex, bounty: state.bounty, daily: state.daily };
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

  function getBonusStats() {
    let seenCount = 0;
    let killUnique = 0;
    for (const entry of Object.values(state.codex || {})) {
      if (entry && entry.seen > 0) seenCount++;
      if (entry && entry.kills > 0) killUnique++;
    }
    return {
      seenCount,
      killUnique,
      hp: seenCount * 10,
      atk: killUnique * 3,
      crit: Math.floor(killUnique / 3) * 0.01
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
    return false;
  }

  function onEvent(type) {
    ensureDailyFresh();
    if (type === 'KILL') state.daily.kills = (state.daily.kills || 0) + 1;
    else if (type === 'ENHANCE') state.daily.enhances = (state.daily.enhances || 0) + 1;
    else if (type === 'JEONGSA') state.daily.jeongsa = (state.daily.jeongsa || 0) + 1;
    persist();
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
    if (state.bounty && !state.bounty.completed && state.bounty.targetName === name) {
      state.bounty.completed = true;
    }
    persist();
  }

  function claimDaily(key) {
    ensureDailyFresh();
    const sp = DAILY_SPECS.find(s => s.key === key);
    if (!sp || (state.daily[key] || 0) < sp.target || state.daily.claimed[key]) return false;
    state.daily.claimed[key] = true;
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
    grantReward(DAILY_BONUS);
    persist();
    renderModal();
    return true;
  }

  function claimBounty() {
    if (!state.bounty || !state.bounty.completed || state.bounty.claimed) return false;
    state.bounty.claimed = true;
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
          <span>조우 <b>${bs.seenCount}/18</b> · 격파 <b>${bs.killUnique}/18</b></span>
          <span style="color:#69db7c;">영구 보너스: 기혈 +${bs.hp} · 위력 +${bs.atk} · 회심 +${Math.round(bs.crit * 100)}%</span>
        </div>
        <div class="mc-grid">${cards.join('')}</div>`;
    }

    modalEl.innerHTML = `
      <div style="width:100%;max-width:650px;max-height:92vh;overflow-y:auto;background:rgba(16,13,10,0.97);border:2px solid #e5c687;border-radius:10px;padding:15px 17px;color:#f5e6c8;box-shadow:0 16px 48px rgba(0,0,0,0.82);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="font-size:17px;font-weight:800;color:#ffd43b;">📜 수련 과제 · 현상수배 · 명인록</div>
          <button id="mcCloseBtn" class="mc-btn">닫기</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          <button class="mc-btn${state.activeTab === 'daily' ? ' active' : ''}" data-tab="daily">일일 과제</button>
          <button class="mc-btn${state.activeTab === 'bounty' ? ' active' : ''}" data-tab="bounty">현상수배</button>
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
    btn.innerHTML = '📜 수련 · 명인록<span id="mcClaimDot" class="mc-dot"></span>';
    btn.addEventListener('click', () => openContentModal());
    box.appendChild(btn);
    updateEntryBadge();
  }

  window.MuContent = {
    hydrate,
    onEvent,
    onMasterSeen,
    onMasterKilled,
    getBonusStats,
    getState: () => ({ codex: state.codex, bounty: state.bounty, daily: state.daily }),
    claimDaily,
    claimDailyBonus,
    claimBounty,
    open: openContentModal,
    close: closeModal
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { hydrate(); injectEntryButton(); });
  } else {
    hydrate();
    injectEntryButton();
  }
})();
