/* 무림(武林) — 저장소·환경설정·백업 모듈 */
window.MuStorage = (() => {
  const SETTINGS_KEY = 'mu_mu_settings_v1';
  const SAVE_KEY = 'mu_mu_save_v1';
  const SAVE_VERSION = 1;

  function loadUserSettings(defaults) {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        return { ...defaults, ...JSON.parse(raw) };
      }
    } catch (_) {}
    return { ...defaults };
  }

  function saveUserSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      return true;
    } catch (_) {
      return false;
    }
  }

  function readRawSave(factions) {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.player || !data.factionKey || (factions && !factions[data.factionKey])) return null;
      return data;
    } catch (_) {
      return null;
    }
  }

  function writeRawSave(payload) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return true;
    } catch (_) {
      return false;
    }
  }

  function removeRawSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
      return true;
    } catch (_) {
      return false;
    }
  }

  function getRawSaveString() {
    try {
      return localStorage.getItem(SAVE_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function parseBackupJson(raw, factions) {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;
    const data = JSON.parse(trimmed);
    if (!data || !data.player || !data.factionKey || (factions && !factions[data.factionKey])) {
      throw new Error('INVALID_SAVE');
    }
    return data;
  }

  function formatSaveStatus(lastSavedAt) {
    if (!lastSavedAt) return '아직 저장된 기록이 없습니다. (8초마다 자동 저장)';
    const d = new Date(lastSavedAt);
    const pad = (n) => String(n).padStart(2, '0');
    return `최근 저장: ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} (8초마다 자동 저장)`;
  }

  return {
    SETTINGS_KEY,
    SAVE_KEY,
    SAVE_VERSION,
    loadUserSettings,
    saveUserSettings,
    readRawSave,
    writeRawSave,
    removeRawSave,
    getRawSaveString,
    parseBackupJson,
    formatSaveStatus
  };
})();
