/* 무림(武林) — 강화·재련·상점·아이템 점수 모듈 */
window.MuEcon = (() => {
  const SLOT_LABELS = {
    WEAPON: '무기',
    ARMOR: '갑옷',
    RELIC: '비급',
    HEADBAND: '머리띠',
    BRACELET: '완갑',
    RING: '반지',
    BOOTS: '신발'
  };

  const ENH_SPECS = [
    { slot: 'WEAPON', label: '⚒️ 신병(무기) 강화', bonus: '공격력 +8 / 단계' },
    { slot: 'ARMOR', label: '🛡️ 무복(갑옷) 강화', bonus: '기혈 +28 · 방어 +3 / 단계' },
    { slot: 'RELIC', label: '📜 심법(비급) 강화', bonus: '공격 +4 · 회심 +0.8% / 단계' },
    { slot: 'HEADBAND', label: '🎀 머리띠 강화', bonus: '기혈 +18 · 내공 +6 / 단계' },
    { slot: 'BRACELET', label: '🦾 완갑 강화', bonus: '공격 +3 · 방어 +2 / 단계' },
    { slot: 'RING', label: '💍 반지 강화', bonus: '회심 +0.7% · 흡기 +0.5 / 단계' },
    { slot: 'BOOTS', label: '🥾 신발 강화', bonus: '방어 +2 · 이속 +4 / 단계' }
  ];

  const REFORGE_SPECS = [
    { slot: 'WEAPON', label: '🔥 무기 재련 (각인 부여)' },
    { slot: 'ARMOR', label: '💠 갑옷 재련 (각인 부여)' },
    { slot: 'RELIC', label: '🔮 비급 재련 (각인 부여)' },
    { slot: 'HEADBAND', label: '🎀 머리띠 재련 (각인 부여)' },
    { slot: 'BRACELET', label: '🦾 완갑 재련 (각인 부여)' },
    { slot: 'RING', label: '💍 반지 재련 (각인 부여)' },
    { slot: 'BOOTS', label: '🥾 신발 재련 (각인 부여)' }
  ];

  const REFORGE_POOLS = {
    WEAPON: [
      { atk: 12, label: '살기(+12공)' },
      { atk: 8, crit: 0.04, label: '예리(+8공·치명4%)' },
      { atk: 6, leech: 0.03, label: '흡혈(+6공·흡혈3%)' },
      { crit: 0.07, label: '파천(치명+7%)' },
      { atk: 16, crit: 0.03, label: '극강(+16공·치명3%)' }
    ],
    ARMOR: [
      { hp: 80, label: '장생(기혈+80)' },
      { def: 7, label: '철벽(방어+7)' },
      { hp: 50, def: 4, label: '호신(기혈+50·방어+4)' },
      { def: 5, leech: 0.02, label: '생기(방어+5·흡혈2%)' },
      { hp: 110, def: 6, label: '불괴(기혈+110·방어+6)' }
    ],
    RELIC: [
      { mp: 25, crit: 0.03, label: '명상(내공+25·치명3%)' },
      { atk: 8, leech: 0.02, label: '혈기(+8공·흡혈2%)' },
      { hp: 70, mp: 20, label: '단전(기혈+70·내공+20)' },
      { crit: 0.06, label: '통찰(치명+6%)' },
      { atk: 12, mp: 15, label: '심검(+12공·내공+15)' }
    ],
    HEADBAND: [
      { hp: 75, mp: 15, label: '청명(기혈+75·내공+15)' },
      { mp: 30, label: '집중(내공+30)' },
      { crit: 0.05, label: '신안(치명+5%)' },
      { def: 5, hp: 45, label: '철모(기혈+45·방어+5)' }
    ],
    BRACELET: [
      { atk: 10, def: 3, label: '파갑(+10공·방어+3)' },
      { atk: 8, crit: 0.03, label: '강완(+8공·치명3%)' },
      { def: 6, hp: 40, label: '수호(기혈+40·방어+6)' },
      { atk: 13, label: '투기(+13공)' }
    ],
    RING: [
      { crit: 0.06, label: '예감(치명+6%)' },
      { leech: 0.03, label: '흡기(흡혈+3%)' },
      { atk: 9, leech: 0.02, label: '혈옥(+9공·흡혈2%)' },
      { crit: 0.04, atk: 7, label: '금환(+7공·치명4%)' }
    ],
    BOOTS: [
      { speed: 22, label: '질풍(이속+22)' },
      { speed: 16, def: 4, label: '경신(이속+16·방어+4)' },
      { speed: 18, hp: 45, label: '비행(이속+18·기혈+45)' },
      { def: 6, speed: 12, label: '운보(이속+12·방어+6)' }
    ]
  };

  const SHOP_SPECS = [
    { kind: 'POTION', title: '🍶 금창약 (단약 +1)', desc: '체력 48% 즉시 회복', cost: 40 },
    { kind: 'STONES', title: '💎 강화석 묶음 (+3)', desc: '장비 슬롯 강화 재료', cost: 120 },
    { kind: 'CHEST', title: '🎁 신병 보물상자', desc: '중급 이상 랜덤 장비 1개', cost: 220 }
  ];

  function getEnhCost(slotEnh, slot) {
    const lv = (slotEnh && slotEnh[slot]) || 0;
    return { lv, silver: 60 + lv * 55, stones: 1 + Math.floor(lv / 2) };
  }

  function rollReforgeAffix(slot) {
    const pool = REFORGE_POOLS[slot] || REFORGE_POOLS.ARMOR;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    const affix = {};
    if (picked.atk) affix.atk = picked.atk;
    if (picked.def) affix.def = picked.def;
    if (picked.hp) affix.hp = picked.hp;
    if (picked.mp) affix.mp = picked.mp;
    if (picked.crit) affix.crit = picked.crit;
    if (picked.leech) affix.leech = picked.leech;
    if (picked.speed) affix.speed = picked.speed;
    return { affix, affixText: picked.label };
  }

  function calcAffixBonusSum(equippedList) {
    const sum = { atk: 0, hp: 0, mp: 0, def: 0, crit: 0, leech: 0, speed: 0 };
    for (const eqIt of equippedList) {
      const af = eqIt && eqIt.affix;
      if (!af) continue;
      sum.atk += af.atk || 0;
      sum.hp += af.hp || 0;
      sum.mp += af.mp || 0;
      sum.def += af.def || 0;
      sum.crit += af.crit || 0;
      sum.leech += af.leech || 0;
      sum.speed += af.speed || 0;
    }
    return sum;
  }

  function calcItemEffectiveScore(item, simbeopKey = null) {
    if (!item) return 0;
    const af = item.affix || {};
    const afScore = (af.atk || 0) * 1.5 + (af.def || 0) * 2 + (af.hp || 0) * 0.25 + (af.mp || 0) * 0.6 + (af.crit || 0) * 350 + (af.leech || 0) * 600 + (af.speed || 0) * 2;
    const synBonus = (simbeopKey && item.type === 'RELIC' && item.simbeopKey === simbeopKey) ? 10000 : 0;
    return (item.score || 0) + afScore + synBonus;
  }

  return {
    SLOT_LABELS,
    ENH_SPECS,
    REFORGE_SPECS,
    REFORGE_POOLS,
    SHOP_SPECS,
    getEnhCost,
    rollReforgeAffix,
    calcAffixBonusSum,
    calcItemEffectiveScore
  };
})();
