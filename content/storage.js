// chrome.storage.local 얇은 래퍼. 테스트 환경처럼 chrome이 없으면 메모리에 저장한다.
(() => {
  const SST = (window.SST = window.SST || {});
  const api = globalThis.chrome;
  const hasChrome = !!api?.storage?.local;
  const mem = {};

  SST.storageGet = async function (key, fallback) {
    if (!hasChrome) return key in mem ? mem[key] : fallback;
    try {
      const out = await api.storage.local.get(key);
      return key in out ? out[key] : fallback;
    } catch {
      return fallback;
    }
  };

  // 이 확장이 저장한 것 전부 지우기 (설정·영수증·게임 정보)
  SST.storageClear = async function () {
    if (!hasChrome) {
      for (const k of Object.keys(mem)) delete mem[k];
      return;
    }
    await api.storage.local.clear();
  };

  // 예전 버전이 남긴 데이터 정리 (v0.2~0.5 영수증 캐시)
  SST.storageCleanup = async function () {
    const OLD = ["receipts"];
    if (!hasChrome) {
      OLD.forEach((k) => delete mem[k]);
      return;
    }
    try {
      await api.storage.local.remove(OLD);
    } catch {}
  };

  SST.storageSet = async function (key, value) {
    if (!hasChrome) {
      mem[key] = value;
      return;
    }
    try {
      await api.storage.local.set({ [key]: value });
    } catch (e) {
      console.warn("[Spend Tracker] 저장 실패", e);
    }
  };
})();
