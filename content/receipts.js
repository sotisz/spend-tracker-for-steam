// 여러 품목을 한 번에 결제한 건은 영수증 페이지에서 품목별 금액과 선물 여부를 가져온다.
// 영수증은 바뀌지 않으므로 한 번 가져온 것은 저장해 두고 다시 요청하지 않는다.
(() => {
  const SST = (window.SST = window.SST || {});

  // 영수증 HTML → { lines: [{ name, amount, gift }] }
  SST.parseReceipt = function parseReceipt(html) {
    if (!html) return null;
    const doc = new DOMParser().parseFromString(html, "text/html");
    const lines = [...doc.querySelectorAll(".purchase_line_items > div")]
      .map((d) => ({
        name: d.querySelector(".purchase_detail_field")?.textContent.replace(/\s+/g, " ").trim(),
        amount: SST._internal.toNumber(d.querySelector(".refund_value")?.textContent),
      }))
      .filter((l) => l.name && l.amount != null);
    if (!lines.length) return null; // 로그인 페이지 등

    // "○○ 님에게 보내는 선물" 블록에 들어 있는 품목 = 선물
    const giftCount = new Map();
    doc.querySelectorAll(".help_purchase_recipient_block.is_gift .help_purchase_content").forEach((e) => {
      const n = e.textContent.replace(/\s+/g, " ").trim();
      giftCount.set(n, (giftCount.get(n) || 0) + 1);
    });
    for (const l of lines) {
      const c = giftCount.get(l.name) || 0;
      l.gift = c > 0;
      if (c > 0) giftCount.set(l.name, c - 1);
    }

    // 품목별 도움말 링크(line_item) — 여기서 품목의 앱 번호를 알 수 있다 (appinfo.js)
    const lineItems = [...doc.querySelectorAll(".help_purchase_button")]
      .map((a) => ({
        name: a.querySelector(".help_purchase_content")?.textContent.replace(/\s+/g, " ").trim(),
        id: (a.getAttribute("href") || "").match(/line_item=(\d+)/)?.[1],
      }))
      .filter((l) => l.name && l.id);

    return { lines, lineItems };
  };

  SST.needsReceipt = (r) =>
    !!r.transid && r.items.length > 1 && ["purchase", "gift", "refund"].includes(r.kind);

  SST.loadReceipts = async function loadReceipts(rows, onProgress, signal) {
    const targets = rows.filter(SST.needsReceipt);
    const cache = await SST.storageGet("receipts_v2", {}); // v2: line_item 포함
    const receipts = {};
    let failed = 0;
    let fetched = 0;

    // 저장된 영수증은 바로 쓰고, 없는 것만 동시에(최대 3개) 가져온다
    const missing = [];
    for (const r of targets) {
      if (cache[r.transid]) receipts[r.transid] = cache[r.transid];
      else missing.push(r.transid);
    }
    const already = targets.length - missing.length;
    onProgress?.(already, targets.length);

    await SST.forEachLimited(
      [...new Set(missing)],
      async (id) => {
        const html = SST._fetchReceiptForTest
          ? await SST._fetchReceiptForTest(id)
          : await SST.helpPage({ type: "fetchReceipt", transid: id }, signal);
        const parsed = html ? SST.parseReceipt(html) : null;
        if (parsed) {
          receipts[id] = cache[id] = parsed;
          fetched++;
        } else if (!signal?.aborted) {
          failed++;
        }
      },
      (done) => onProgress?.(already + done, targets.length),
      signal
    );

    if (fetched) await SST.storageSet("receipts_v2", cache);
    return { receipts, failed, total: targets.length };
  };
})();
