// 구매 내역 표의 각 행을 { date, items, kind, total, walletChange, currency, ... } 객체로 바꾼다.
// 행 종류는 가능한 한 문구가 아니라 페이지 구조(클래스, 링크)로 판단해서 스팀 언어 설정과 관계없이 동작한다.
(() => {
  const SST = (window.SST = window.SST || {});

  // 구조로 판단이 안 될 때만 쓰는 예비 문구 (한국어·영어·일본어·중국어)
  const RE = {
    market: /장터|Market|マーケット|市场|市場/i,
    refund: /^\s*(환불|Refund|返金|退款)/i,
    refundWord: /^(환불|Refunded|Refund|返金|退款)$/i,
    wallet: /지갑 자금|Wallet|ウォレット|钱包|錢包/i,
    ingame: /게임 내 구매|In-Game|ゲーム内|游戏内|遊戲內/i,
    gift: /선물|Gift|ギフト|礼物|禮物/i,
    giftLine: /님에게 선물 보냄|^Gift sent to|^Sent as a gift/i,
  };

  // ---------- 금액 ----------
  // "15,150" "916.69" "12,34" "1.234.000" 같은 문자열을 숫자로
  function toNumber(s) {
    s = (s || "").replace(/[^\d.,]/g, "");
    if (!s) return null;
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, ""); // 1.234.000 (점이 천 단위)
    } else if (/,\d{1,2}$/.test(s)) {
      s = s.replace(/\./g, "").replace(",", "."); // 1.234,56 (쉼표가 소수점)
    } else {
      s = s.replace(/,/g, "");
    }
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : null;
  }

  const parseAmount = (text) => (/\d/.test(text || "") ? toNumber(text) : null);

  // "+₩ 5,000" → 5000, "-₩ 100" → -100, 빈 칸 → 0
  function parseSigned(text) {
    const t = (text || "").trim();
    if (!/\d/.test(t)) return 0;
    const v = toNumber(t) || 0;
    return t.startsWith("-") ? -v : v;
  }

  function currencySymbol(text) {
    const m = (text || "").replace(/^[\s+\-]+/, "").match(/[^\d\s.,+\-]+/);
    return m ? m[0] : "";
  }

  // ---------- 날짜 ----------
  const MONTHS = {
    // en
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
    // de
    mär: 3, mrz: 3, mai: 5, okt: 10, dez: 12,
    // fr
    janv: 1, févr: 2, fév: 2, fev: 2, mars: 3, avr: 4, juin: 6, juil: 7, aoû: 8, aou: 8, déc: 12,
    // es / pt / it
    ene: 1, abr: 4, ago: 8, dic: 12, set: 9, out: 10, gen: 1, mag: 5, giu: 6, lug: 7, ott: 10,
    // ru
    янв: 1, фев: 2, мар: 3, апр: 4, мая: 5, май: 5, июн: 6, июл: 7, авг: 8, сен: 9, окт: 10, ноя: 11, дек: 12,
  };

  function monthFromWord(w) {
    const s = w.toLowerCase().replace(/\./g, "");
    for (const len of [5, 4, 3]) {
      if (s.length >= len && MONTHS[s.slice(0, len)]) return MONTHS[s.slice(0, len)];
    }
    return null;
  }

  const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const valid = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31;

  // "2026년 9월 25일", "25 Sep, 2026", "Sep 25, 2026", "2026年9月25日", "25. Okt. 2026", "25/09/2026"
  function parseDate(text) {
    const s = (text || "").trim();
    const nums = s.match(/\d+/g) || [];
    const yi = nums.findIndex((n) => n.length === 4);
    if (yi < 0) return null;
    const y = +nums[yi];
    const others = nums.filter((_, i) => i !== yi).map(Number);

    const words = s.match(/[^\d\s.,/\-年月日년월일]+/g) || [];
    const month = words.map(monthFromWord).find(Boolean);
    if (month && others.length >= 1 && valid(y, month, others[0])) return iso(y, month, others[0]);

    if (others.length >= 2) {
      // 연도가 앞이면 연-월-일(한·중·일), 뒤면 일-월-연
      const [a, b] = others;
      if (yi === 0 && valid(y, a, b)) return iso(y, a, b);
      if (valid(y, b, a)) return iso(y, b, a);
      if (valid(y, a, b)) return iso(y, a, b);
    }
    const d = new Date(s.replace(/,/g, ""));
    return isNaN(d) ? null : iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  // ---------- 행 ----------
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

  function parseRow(tr) {
    const q = (sel) => tr.querySelector(sel);
    const onclick = tr.getAttribute("onclick") || "";
    const typeText = clean(q(".wht_type")?.innerText);
    const itemsEl = q(".wht_items");
    const children = itemsEl ? [...itemsEl.children] : [];

    // 선물 받는 사람 줄: 프로필 링크가 들어 있는 줄
    const isGiftLine = (c) => !!c.querySelector?.("a[data-miniprofile], a[href*='steamcommunity.com/profiles'], a[href*='steamcommunity.com/id/']") || RE.giftLine.test(clean(c.innerText));
    const isRefundMark = (c) => c.classList?.contains("wth_item_refunded") || RE.refundWord.test(clean(c.innerText));

    const hasGiftLine = children.some(isGiftLine);
    const refundMarked = children.some(isRefundMark);
    let items = children.filter((c) => !isGiftLine(c) && !isRefundMark(c)).map((c) => clean(c.innerText)).filter(Boolean);
    if (!children.length && itemsEl) items = [clean(itemsEl.innerText)].filter(Boolean);

    const walletChange = parseSigned(q(".wht_wallet_change")?.innerText);
    const totalText = q(".wht_total")?.innerText || "";
    const itemsText = items.join(" | ");

    let kind = "purchase";
    if (/steamcommunity\.com\/market/.test(onclick) || RE.market.test(typeText)) kind = "market";
    else if (refundMarked || RE.refund.test(typeText)) kind = "refund";
    else if ((/HelpWithMyPurchase/.test(onclick) && walletChange > 0 && !children.length) || RE.wallet.test(itemsText)) kind = "wallet";
    else if (/HelpWithItemPurchase/.test(onclick) || RE.ingame.test(typeText)) kind = "ingame";
    else if (hasGiftLine || RE.gift.test(typeText)) kind = "gift";

    return {
      date: parseDate(q(".wht_date")?.innerText),
      items,
      kind,
      hasGiftLine,
      typeText,
      total: parseAmount(totalText),
      walletChange,
      currency: currencySymbol(totalText) || currencySymbol(q(".wht_wallet_change")?.innerText),
      transid: onclick.match(/transid=(\d+)/)?.[1] || null,
      appid: +(onclick.match(/[?&]appid=(\d+)/)?.[1] || 0) || null,
    };
  }

  SST.parseRows = function parseRows(root = document) {
    return [...root.querySelectorAll("tr.wallet_table_row")].map(parseRow).filter((r) => r.date);
  };

  SST._internal = Object.assign(SST._internal || {}, { toNumber, parseDate, parseSigned, currencySymbol });
})();
