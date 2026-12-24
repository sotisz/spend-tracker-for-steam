// 영수증 페이지(help.steampowered.com)는 다른 도메인이라 콘텐츠 스크립트에서 바로 읽을 수 없다.
// 백그라운드에서 대신 가져와 HTML을 돌려준다. 숫자로 된 거래·품목 번호만 받아 주소를 직접 만들기 때문에
// 다른 사이트를 가져오는 데 쓰일 수 없다.
const api = chrome;
const isId = (v) => /^\d{5,25}$/.test(String(v || ""));

api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!sender.url || !sender.url.startsWith("https://store.steampowered.com/")) return;

  let url = null;
  if (msg?.type === "fetchReceipt" && isId(msg.transid)) {
    url = `https://help.steampowered.com/wizard/HelpWithTransaction?transid=${msg.transid}`;
  } else if (msg?.type === "fetchLineItem" && isId(msg.transid) && isId(msg.lineItem)) {
    url = `https://help.steampowered.com/wizard/HelpWithMyPurchase?line_item=${msg.lineItem}&transid=${msg.transid}`;
  } else {
    return;
  }

  fetch(url, { credentials: "include" })
    .then(async (r) => (r.ok ? sendResponse({ ok: true, html: await r.text() }) : sendResponse({ ok: false, status: r.status })))
    .catch((err) => sendResponse({ ok: false, status: 0, error: String(err) }));
  return true; // 비동기 응답
});
