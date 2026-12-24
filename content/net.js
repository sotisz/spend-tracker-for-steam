// 스팀 서버 요청을 한곳에서 관리한다.
//  - 동시에 최대 3개까지만 보내고, 요청 시작 사이에 간격을 둔다 (스팀에 부담을 주지 않도록)
//  - 스팀이 잠깐 막거나(429) 서버 오류(5xx)가 나면 잠시 쉬었다가 다시 시도한다
//  - 취소 신호(signal.aborted)가 오면 새 요청을 시작하지 않는다
(() => {
  const SST = (window.SST = window.SST || {});
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const MAX_CONCURRENT = 3;
  const MIN_GAP_MS = 150; // 요청 시작 사이 최소 간격
  const RETRY_DELAYS = [2000, 5000]; // 429·5xx 일 때 기다렸다가 다시 시도

  let active = 0;
  let lastStart = 0;
  const queue = [];

  function pump() {
    while (active < MAX_CONCURRENT && queue.length) {
      const job = queue.shift();
      active++;
      job().finally(() => {
        active--;
        pump();
      });
    }
  }

  // 동시 실행 수와 간격을 지키며 fn을 실행
  // 대기 중에 취소되면 보내지 않고 바로 끝낸다
  function schedule(fn, signal) {
    return new Promise((resolve, reject) => {
      queue.push(async () => {
        if (signal?.aborted) return resolve(null);
        const wait = lastStart + MIN_GAP_MS - Date.now();
        lastStart = Math.max(Date.now(), lastStart + MIN_GAP_MS);
        if (wait > 0) await sleep(wait);
        if (signal?.aborted) return resolve(null);
        try {
          resolve(await fn());
        } catch (e) {
          reject(e);
        }
      });
      pump();
    });
  }

  const retryable = (status) => status === 429 || (status >= 500 && status < 600);

  /**
   * attempt(): { ok, status, value } 를 돌려주는 함수
   * 실패하면 null, 성공하면 value
   */
  async function withRetry(attempt, signal) {
    for (let i = 0; ; i++) {
      if (signal?.aborted) return null;
      const res = await schedule(attempt, signal);
      if (res?.ok) return res.value;
      if (!retryable(res?.status) || i >= RETRY_DELAYS.length) return null;
      await sleep(RETRY_DELAYS[i]);
    }
  }

  // 백그라운드를 통해 help.steampowered.com 페이지 가져오기
  SST.helpPage = function helpPage(msg, signal) {
    return withRetry(async () => {
      if (SST._test?.background) {
        const html = await SST._test.background(msg);
        return html ? { ok: true, value: html } : { ok: false, status: 404 };
      }
      const api = globalThis.chrome;
      if (!api?.runtime?.sendMessage) return { ok: false, status: 0 };
      const r = await api.runtime.sendMessage(msg);
      return r?.ok ? { ok: true, value: r.html } : { ok: false, status: r?.status || 0 };
    }, signal);
  };

  // 스팀 상점·API JSON 가져오기
  SST.getJson = function getJson(url, opts, signal) {
    return withRetry(async () => {
      try {
        const r = await fetch(url, opts);
        if (!r.ok) return { ok: false, status: r.status };
        return { ok: true, value: await r.json() };
      } catch {
        return { ok: false, status: 0 };
      }
    }, signal);
  };

  // 목록을 동시에(최대 3개) 처리하되, 완료될 때마다 진행 상황을 알린다
  SST.forEachLimited = async function forEachLimited(items, worker, onProgress, signal) {
    let done = 0;
    await Promise.all(
      items.map(async (item, i) => {
        if (signal?.aborted) return;
        await worker(item, i);
        onProgress?.(++done, items.length);
      })
    );
  };
})();
