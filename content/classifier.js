// 행 목록(+영수증)을 품목 단위 항목으로 나누고, 연도별·게임별로 집계한다.
//
// 금액 두 가지:
//  - paid  : 카드·간편결제 등 외부 결제수단으로 실제 나간 돈 (지갑 충전 포함, 지갑으로 산 것은 제외)
//  - spent : 게임에 쓴 금액 (지갑으로 산 것 포함, 지갑 충전 자체는 제외) → 게임별 합계에 사용
(() => {
  const SST = (window.SST = window.SST || {});

  // 내부 키 (화면에는 번역해서 표시)
  const MULTI = "__multi__";
  const WALLET = "__wallet__";
  const NOINFO = "__noinfo__";

  // DLC를 본편 이름으로 묶는 규칙
  //  1) 스팀 상점 데이터(appinfo.js)로 본편을 알면 → 그 본편
  //  2) 모르면 스팀 DLC 표기 "게임 - DLC" → "게임"
  //  3) 그 외에는 이름 그대로 (콜론으로는 자르지 않음: "Hollow Knight: Silksong"은 별개 게임)
  const DASH = /\s+[-–—]\s+/;

  function makeResolver(lookup) {
    const memo = new Map();
    return function resolve(name) {
      if (memo.has(name)) return memo.get(name);
      let out = lookup?.(name) || null;
      if (!out) {
        const parts = name.split(DASH);
        out = parts.length > 1 && parts[0].trim() ? parts[0].trim() : name;
      }
      memo.set(name, out);
      return out;
    };
  }

  const itemsKey = (items) => items.slice().sort().join(" | ");

  function computeAmounts(row) {
    const T = row.total;
    const W = row.walletChange || 0;
    switch (row.kind) {
      case "market":
        return { paid: 0, spent: 0 };
      case "wallet":
        return { paid: T || 0, spent: 0 };
      case "refund":
        // 지갑으로 돌아온 부분(W>0)은 결제수단 환불이 아님
        return { paid: -((T || 0) - Math.max(W, 0)), spent: -(T || 0) };
      default:
        // W<0 이면 지갑에서 빠진 금액 → 외부 결제는 그만큼 적다
        return { paid: (T || 0) + Math.min(W, 0), spent: T || 0 };
    }
  }

  // 영수증 품목 중 이 행에 나온 품목만 고른다 (부분 환불 대비)
  function pickLines(lines, items) {
    const want = new Map();
    items.forEach((n) => want.set(n, (want.get(n) || 0) + 1));
    const picked = lines.filter((l) => {
      const c = want.get(l.name) || 0;
      if (c > 0) want.set(l.name, c - 1);
      return c > 0;
    });
    return picked.length ? picked : lines;
  }

  function entry(r, o) {
    return {
      date: r.date,
      year: r.year,
      kind: r.kind,
      name: o.name,
      game: o.game || null, // 나중에 makeResolver 로 정함
      gameNames: o.gameNames || [],
      gift: !!o.gift,
      split: !!o.split,
      paid: r.paid * o.share,
      spent: r.spent * o.share,
      estimated: !!r.estimated,
      currency: r.currency,
    };
  }

  function toEntries(r, receipts) {
    if (r.kind === "market") return [];
    if (r.kind === "wallet") return [entry(r, { name: r.items[0] || WALLET, game: WALLET, share: 1 })];

    const rowGift = r.kind === "gift" || r.hasGiftLine;

    if (!r.items.length) {
      return [entry(r, { name: "", game: r.kind === "refund" ? NOINFO : MULTI, gift: rowGift, share: 1 })];
    }
    if (r.kind === "ingame" || r.items.length === 1) {
      return [entry(r, { name: r.items.join(" "), gameNames: [r.items[0]], gift: rowGift, share: 1 })];
    }

    const rec = receipts[r.transid];
    if (rec?.lines?.length) {
      const lines = pickLines(rec.lines, r.items);
      const sum = lines.reduce((s, l) => s + l.amount, 0);
      return lines.map((l) =>
        entry(r, {
          name: l.name,
          gameNames: [l.name],
          gift: r.kind === "refund" ? rowGift : l.gift,
          share: sum > 0 ? l.amount / sum : 1 / lines.length,
          split: true,
        })
      );
    }

    // 영수증이 없으면: 같은 게임의 DLC끼리면 그 게임으로, 아니면 묶음 결제로 (아래에서 결정)
    return [entry(r, { name: r.items.join(", "), gameNames: r.items, gift: rowGift, share: 1 })];
  }

  // 1단계: 행 정리 + 품목 단위 항목 만들기 (선물 토글과 무관)
  SST.classify = function classify(rawRows, receipts = {}, appInfo = null) {
    // 오래된 것부터 처리해야 금액이 빈 환불을 앞선 구매와 짝지을 수 있다.
    const rows = rawRows
      .map((r, i) => ({ ...r, _i: i }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b._i - a._i));

    const lastPurchase = new Map();
    const notes = [];

    for (const r of rows) {
      if (r.kind === "refund" && r.total == null) {
        const match = lastPurchase.get(itemsKey(r.items));
        if (match) {
          r.total = match.total;
          r.walletChange = -Math.min(match.walletChange, 0); // 지갑 사용분은 지갑으로 환불
          r.estimated = true;
          notes.push({ key: "noteBlankRefund", vars: { date: r.date, items: r.items.join(", ") } });
        } else {
          r.total = 0;
          notes.push({ key: "noteBlankRefundZero", vars: { date: r.date, items: r.items.join(", ") } });
        }
      }
      Object.assign(r, computeAmounts(r));
      r.year = r.date.slice(0, 4);
      if (["purchase", "gift", "ingame"].includes(r.kind)) lastPurchase.set(itemsKey(r.items), r);
    }

    const entries = rows.flatMap((r) => toEntries(r, receipts)).reverse(); // 최신순

    // 게임 이름 정하기: 전체 품목 이름을 알아야 "본편을 샀는지" 판단할 수 있다
    const resolve = makeResolver(appInfo?.lookup);
    for (const e of entries) {
      if (e.game) continue;
      const games = [...new Set(e.gameNames.map(resolve))];
      e.game = games.length === 1 ? games[0] : MULTI;
    }

    // 통화 목록: 가장 최근 결제의 통화를 맨 앞에 (지금 계정 통화)
    const currencies = [];
    for (const e of entries) if (e.currency && !currencies.includes(e.currency)) currencies.push(e.currency);

    return {
      rows: rows.slice().reverse(),
      entries,
      notes,
      currencies,
      currency: currencies[0] || "",
      firstDate: rows[0]?.date,
      lastDate: rows[rows.length - 1]?.date,
      appStats: appInfo?.stats || null,
      splitRows: rows.filter((r) => receipts[r.transid] && r.items.length > 1).length,
    };
  };

  // 2단계: 선물 포함 여부에 따라 집계
  SST.aggregate = function aggregate(result, { includeGifts = false, currency = result.currency } = {}) {
    // 통화가 다른 금액은 절대 더하지 않는다
    const all = result.entries.filter((e) => !currency || !e.currency || e.currency === currency);
    const es = includeGifts ? all : all.filter((e) => !e.gift);
    const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);

    const giftEntries = all.filter((e) => e.gift);
    const summary = {
      paidNet: sum(es, (e) => e.paid),
      refundedToCard: -sum(es.filter((e) => e.paid < 0), (e) => e.paid),
      walletTopups: sum(es.filter((e) => e.kind === "wallet"), (e) => e.paid),
      gifts: sum(giftEntries, (e) => e.spent),
      giftCount: giftEntries.filter((e) => e.kind !== "refund").length,
    };

    const yearMap = new Map();
    for (const e of es) {
      const y = yearMap.get(e.year) || { year: e.year, paidNet: 0, refundedToCard: 0, spent: 0, gifts: 0, entries: [] };
      if (e.kind !== "wallet") y.entries.push(e);
      y.paidNet += e.paid;
      if (e.paid < 0) y.refundedToCard += -e.paid;
      y.spent += e.spent;
      if (e.gift) y.gifts += e.spent;
      yearMap.set(e.year, y);
    }
    const years = [...yearMap.values()].sort((a, b) => b.year.localeCompare(a.year));

    const gameMap = new Map();
    for (const e of es) {
      if (e.kind === "wallet") continue;
      const g = gameMap.get(e.game) || { game: e.game, net: 0, own: 0, gift: 0, refunded: 0, entries: [] };
      g.entries.push(e);
      if (e.kind === "refund") g.refunded += -e.spent;
      else if (e.gift) g.gift += e.spent;
      else g.own += e.spent;
      g.net += e.spent;
      gameMap.set(e.game, g);
    }
    const games = [...gameMap.values()]
      .filter((g) => Math.abs(g.net) > 0.005)
      .sort((a, b) => b.net - a.net);

    const multi = es.filter((e) => e.game === MULTI);

    return { summary, years, games, multi };
  };

  SST.MULTI = MULTI;
  SST.WALLET = WALLET;
  SST.NOINFO = NOINFO;
  SST._internal = Object.assign(SST._internal || {}, { makeResolver, computeAmounts, pickLines });
})();
