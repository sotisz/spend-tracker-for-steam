// 스팀 상점 데이터로 각 품목이 게임인지 DLC인지, DLC라면 본편이 무엇인지 알아낸다.
//
// 1) 내 라이브러리(보유 앱 번호 목록)를 받아 상점 데이터(이름·종류·본편)를 조회 → 이름이 같은 품목은 바로 연결
// 2) 이름이 안 맞는 품목(선물, 환불한 게임, 이름이 다른 패키지)은 영수증에서 앱 번호를 찾음
//    - 품목이 하나인 결제: 영수증 페이지에 appid가 있음
//    - 여러 품목 결제: 품목별 페이지(line_item)에 appid가 있음
//    - 게임 내 구매: 구매 내역 줄의 링크에 appid가 있음
// 3) 그래도 못 찾으면 classifier가 "게임 - DLC" 표기로만 묶는다
//
// 조회 결과는 저장해 두고 다시 요청하지 않는다 (상점 데이터는 30일마다 새로 받음).
(() => {
  const SST = (window.SST = window.SST || {});
  const APPS_KEY = "apps_v1";
  const NAMES_KEY = "nameApp_v1";
  const TTL = 30 * 24 * 3600 * 1000;

  // 스팀 페이지 언어 → 상점 API 언어 이름
  const STEAM_LANG = {
    ko: "koreana", ja: "japanese", "zh-cn": "schinese", zh: "schinese", "zh-tw": "tchinese", en: "english",
    de: "german", fr: "french", es: "spanish", "es-419": "latam", ru: "russian", "pt-br": "brazilian", pt: "portuguese",
    it: "italian", pl: "polish", tr: "turkish", th: "thai", uk: "ukrainian", vi: "vietnamese", nl: "dutch",
  };
  function steamLang() {
    const l = (document.documentElement.lang || "en").toLowerCase();
    return STEAM_LANG[l] || STEAM_LANG[l.split("-")[0]] || "english";
  }

  // ---------- 네트워크 (요청 수 제한·재시도는 net.js) ----------
  async function fetchOwnedApps(signal) {
    if (SST._test?.ownedApps) return SST._test.ownedApps();
    const j = await SST.getJson("https://store.steampowered.com/dynamicstore/userdata/", { credentials: "include" }, signal);
    if (!j) throw new Error("userdata unavailable");
    return Array.isArray(j.rgOwnedApps) ? j.rgOwnedApps : [];
  }

  async function fetchStoreItems(appids, language, signal) {
    if (SST._test?.storeItems) return SST._test.storeItems(appids, language);
    const input = {
      ids: appids.map((appid) => ({ appid })),
      context: { language, country_code: "US" },
      data_request: { include_basic_info: true, include_related_items: true },
    };
    const j = await SST.getJson(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=${encodeURIComponent(JSON.stringify(input))}`, undefined, signal);
    if (!j) throw new Error("store data unavailable");
    return j.response?.store_items || [];
  }

  const viaBackground = (msg, signal) => SST.helpPage(msg, signal);

  const appidsIn = (html) => [...new Set([...(html || "").matchAll(/[?&]appid=(\d+)/g)].map((m) => +m[1]))];

  // ---------- 상점 데이터 캐시 ----------
  // apps[appid] = { names: { koreana: "...", english: "..." }, type, parent, at }
  async function ensureApps(apps, ids, langs, signal) {
    const now = Date.now();
    for (const language of langs) {
      const missing = [...new Set(ids)].filter((id) => id && !(apps[id] && apps[id].names?.[language] && now - apps[id].at < TTL));
      const batches = [];
      for (let i = 0; i < missing.length; i += 100) batches.push(missing.slice(i, i + 100));
      const results = await Promise.all(
        batches.map((batch) =>
          fetchStoreItems(batch, language, signal).catch((e) => {
            console.warn("[Spend Tracker] 상점 데이터 조회 실패", e);
            return [];
          })
        )
      );
      for (const items of results) {
        for (const it of items) {
          if (!it?.appid) continue;
          const a = (apps[it.appid] ||= { names: {} });
          if (it.name) a.names[language] = it.name;
          a.type = it.type ?? a.type;
          a.parent = it.related_items?.parent_appid || 0;
          a.at = now;
        }
      }
    }
  }

  // ---------- 본편 찾기 ----------
  /**
   * rows: 파서 결과, receipts: 영수증 파싱 결과(transid별)
   * 반환: { lookup(name) → 본편 이름 | null, stats }
   */
  SST.resolveApps = async function resolveApps(rows, receipts, onProgress, signal) {
    const language = steamLang();
    const langs = language === "english" ? ["english"] : [language, "english"];
    const apps = await SST.storageGet(APPS_KEY, {});
    const nameApp = await SST.storageGet(NAMES_KEY, {}); // 품목 이름 → appid (0 = 찾아봤지만 없음)
    const stats = { owned: 0, matchedByLibrary: 0, matchedByReceipt: 0, unresolved: 0 };

    // 1) 내 라이브러리
    let owned = [];
    try {
      owned = await fetchOwnedApps(signal);
    } catch (e) {
      console.warn("[Spend Tracker] 라이브러리 조회 실패", e);
    }
    stats.owned = owned.length;
    await ensureApps(apps, owned, langs, signal);

    const byName = new Map();
    const indexNames = () => {
      for (const [id, a] of Object.entries(apps)) for (const n of Object.values(a.names || {})) if (!byName.has(n)) byName.set(n, +id);
    };
    indexNames();

    // 게임 내 구매는 줄 링크에 appid가 있다
    for (const r of rows) if (r.kind === "ingame" && r.appid && r.items[0]) nameApp[r.items[0]] = r.appid;

    // 2) 이름이 안 맞는 품목은 영수증에서 appid 찾기
    const relevant = rows.filter((r) => !["wallet", "market"].includes(r.kind) && r.items.length);
    const allNames = [...new Set(relevant.flatMap((r) => r.items))];
    const pending = allNames.filter((n) => !byName.has(n) && !(n in nameApp));
    const todo = []; // { name, row }
    for (const name of pending) {
      const row = relevant.find((r) => r.items.includes(name) && r.transid);
      if (row) todo.push({ name, row });
    }

    // 같은 영수증의 품목 목록은 한 번만 가져오도록 거래 번호별로 공유
    const lineCache = new Map(); // transid → Promise<[{ name, id }]>
    const linesOf = (transid) => {
      if (!lineCache.has(transid)) {
        const known = receipts[transid]?.lineItems;
        lineCache.set(
          transid,
          known ? Promise.resolve(known) : viaBackground({ type: "fetchReceipt", transid }, signal).then((h) => SST.parseReceipt(h)?.lineItems || [])
        );
      }
      return lineCache.get(transid);
    };

    await SST.forEachLimited(
      todo,
      async ({ name, row }) => {
        let ids = [];
        let looked = false; // 페이지를 실제로 받아 봤는지 (실패와 "없음"을 구분)
        if (row.items.length === 1) {
          const html = await viaBackground({ type: "fetchReceipt", transid: row.transid }, signal);
          looked = html != null;
          ids = appidsIn(html);
        } else {
          // 여러 품목: 영수증의 품목별 링크(line_item)를 따라가 appid 확인
          const li = (await linesOf(row.transid)).find((l) => l.name === name);
          if (li) {
            const html = await viaBackground({ type: "fetchLineItem", transid: row.transid, lineItem: li.id }, signal);
            looked = html != null;
            ids = appidsIn(html);
          }
        }
        if (!ids.length) {
          if (looked) nameApp[name] = 0; // 받아 봤는데 없음 → 다시 찾지 않음. 요청 실패면 다음에 다시 시도
          return;
        }
        await ensureApps(apps, ids, langs, signal);
        // 여러 앱이 나오면(예: 본편+DLC가 든 패키지) 이름이 같은 것 → 게임 → 첫 번째 순으로 고른다
        const named = ids.find((id) => Object.values(apps[id]?.names || {}).includes(name));
        const game = ids.find((id) => apps[id]?.type === 0 && !apps[id]?.parent);
        nameApp[name] = named || game || ids[0];
      },
      onProgress,
      signal
    );

    // 본편 정보도 필요하다 (선물한 DLC의 본편은 내 라이브러리에 없을 수 있음)
    const idOf = (n) => byName.get(n) || nameApp[n] || 0;
    const parents = allNames.map((n) => apps[idOf(n)]?.parent).filter(Boolean);
    await ensureApps(apps, parents, langs, signal);

    await SST.storageSet(APPS_KEY, apps);
    await SST.storageSet(NAMES_KEY, nameApp);

    // 본편 이름은 가능하면 내 구매 내역에 나온 이름을 쓴다 (예: "DJMAX RESPECT V")
    const historyNameOf = new Map();
    for (const n of allNames) {
      const id = idOf(n);
      if (id && !apps[id]?.parent && !historyNameOf.has(id)) historyNameOf.set(id, n);
    }
    const appName = (id) => historyNameOf.get(id) || apps[id]?.names?.[language] || apps[id]?.names?.english || null;

    for (const n of allNames) {
      if (byName.has(n)) stats.matchedByLibrary++;
      else if (nameApp[n]) stats.matchedByReceipt++;
      else stats.unresolved++;
    }

    return {
      stats,
      lookup(name) {
        const id = idOf(name);
        if (!id || !apps[id]) return null;
        const parent = apps[id].parent;
        if (parent && !apps[parent]) return null; // 본편 정보를 못 받았으면 이름 규칙에 맡긴다
        return appName(parent || id);
      },
    };
  };

  SST._internal = Object.assign(SST._internal || {}, { appidsIn, steamLang });
})();
