// 구매 내역 페이지의 "더 보기" 버튼을 끝까지 눌러 모든 결제 건을 불러온다.
(() => {
  const SST = (window.SST = window.SST || {});

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rowCount = () => document.querySelectorAll("tr.wallet_table_row").length;
  const isVisible = (el) =>
    !!el && el.offsetParent !== null && getComputedStyle(el).display !== "none";

  SST.loadAll = async function loadAll(onProgress, signal) {
    for (;;) {
      if (signal?.aborted) break;
      onProgress?.(rowCount());
      const btn = document.querySelector("#load_more_button");

      if (!isVisible(btn)) {
        // 로딩 중이라 버튼이 잠깐 숨었을 수 있으니 한 번 더 확인한다.
        await sleep(1500);
        if (!isVisible(document.querySelector("#load_more_button"))) break;
        continue;
      }

      const before = rowCount();
      btn.click();

      // 새 행이 붙을 때까지 최대 15초 기다린다.
      const start = Date.now();
      while (rowCount() === before && Date.now() - start < 15000 && !signal?.aborted) {
        await sleep(300);
      }
      if (rowCount() === before) break; // 더 불러올 것이 없거나 응답 없음
    }
    onProgress?.(rowCount());
    return rowCount();
  };
})();
