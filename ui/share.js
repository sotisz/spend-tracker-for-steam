// 커뮤니티에 올릴 공유 이미지(1200×630)를 캔버스에 그린다. 외부 라이브러리 없음.
// 이미지는 브라우저 안에서만 만들어지고 어디에도 올리지 않는다 (저장·클립보드 복사만).
(() => {
  const SST = (window.SST = window.SST || {});

  const W = 1200;
  const H = 630;
  const C = {
    bgTop: "#1b2838",
    bgBottom: "#2a475e",
    text: "#ffffff",
    sub: "#c7d5e0",
    muted: "#8f98a0",
    line: "#3d4f63",
    bar: "#4a9fd8", // 어두운 배경 대비 검증한 색 (차트와 같음)
    accent: "#66c0f4",
  };
  const FONT = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Hiragino Sans","Yu Gothic","Microsoft YaHei","PingFang SC",system-ui,Arial,sans-serif';
  const font = (size, weight = 400) => `${weight} ${size}px ${FONT}`;

  // 폭을 넘으면 말줄임표로 자르기
  function fit(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let lo = 0;
    let hi = text.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(text.slice(0, mid) + "…").width <= maxW) lo = mid;
      else hi = mid - 1;
    }
    return text.slice(0, lo) + "…";
  }

  function roundTopRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  }

  function logo(ctx, x, y, s) {
    const hs = [0.35, 0.6, 0.45, 0.8];
    const bw = s / 6;
    hs.forEach((h, i) => {
      ctx.fillStyle = C.accent;
      const bh = s * h;
      ctx.fillRect(x + i * bw * 1.4, y + s - bh, bw, bh);
    });
  }

  /**
   * data: { title, period, totalLabel, totalValue, statLine, years:[{label,value}], topTitle,
   *         top:[{name, value, share}], footer, giftNote, hideAmounts, fmt, compact }
   */
  SST.drawShareCard = function drawShareCard(canvas, d) {
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // 배경
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, C.bgTop);
    g.addColorStop(1, C.bgBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const PAD = 56;
    ctx.textBaseline = "alphabetic";

    // 머리: 제목 + 기간
    logo(ctx, PAD, 44, 34);
    ctx.fillStyle = C.text;
    ctx.font = font(30, 700);
    ctx.fillText(d.title, PAD + 52, 74);
    ctx.fillStyle = C.muted;
    ctx.font = font(20);
    ctx.textAlign = "right";
    ctx.fillText(d.period, W - PAD, 72);
    ctx.textAlign = "left";

    // 큰 숫자
    ctx.fillStyle = C.muted;
    ctx.font = font(20);
    ctx.fillText(d.totalLabel, PAD, 140);
    ctx.fillStyle = C.text;
    ctx.font = font(64, 800);
    ctx.fillText(fit(ctx, d.totalValue, 560), PAD, 210);
    ctx.fillStyle = C.sub;
    ctx.font = font(20);
    ctx.fillText(fit(ctx, d.statLine, 560), PAD, 248);

    // 왼쪽 아래: 연도별 막대
    const chart = { x: PAD, y: 290, w: 560, h: 240 };
    const ys = d.years.slice(-15); // 너무 많으면 최근 15년
    const max = Math.max(1, ...ys.map((y) => y.value));
    const slot = chart.w / Math.max(ys.length, 1);
    const bw = Math.max(4, Math.min(48, slot * 0.62));
    const base = chart.y + chart.h - 30;
    const plotH = chart.h - 64;
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chart.x, base + 0.5);
    ctx.lineTo(chart.x + chart.w, base + 0.5);
    ctx.stroke();
    const labelEvery = Math.max(1, Math.ceil(ys.length / 8));
    ys.forEach((y, i) => {
      const cx = chart.x + slot * i + slot / 2;
      const h = Math.max(0, (y.value / max) * plotH);
      ctx.fillStyle = C.bar;
      if (h > 0) {
        roundTopRect(ctx, cx - bw / 2, base - h, bw, h, 4);
        ctx.fill();
      }
      ctx.textAlign = "center";
      if ((ys.length - 1 - i) % labelEvery === 0) {
        ctx.fillStyle = C.muted;
        ctx.font = font(16);
        ctx.fillText(y.label, cx, base + 24);
      }
      if (!d.hideAmounts && ys.length <= 8 && y.value > 0) {
        ctx.fillStyle = C.sub;
        ctx.font = font(15);
        ctx.fillText(d.compact(y.value), cx, base - h - 8);
      }
      ctx.textAlign = "left";
    });

    // 오른쪽: 많이 쓴 게임
    const L = { x: 680, y: 140, w: W - PAD - 680 };
    ctx.fillStyle = C.muted;
    ctx.font = font(20);
    ctx.fillText(d.topTitle, L.x, L.y);
    const rowH = 72;
    d.top.slice(0, 5).forEach((t, i) => {
      const y = L.y + 28 + i * rowH;
      ctx.fillStyle = C.accent;
      ctx.font = font(22, 700);
      ctx.fillText(String(i + 1), L.x, y + 28);
      const right = d.hideAmounts ? `${Math.round(t.share * 100)}%` : d.fmt(t.value);
      ctx.font = font(20, 600);
      const rw = ctx.measureText(right).width;
      ctx.fillStyle = C.sub;
      ctx.textAlign = "right";
      ctx.fillText(right, L.x + L.w, y + 28);
      ctx.textAlign = "left";
      ctx.fillStyle = C.text;
      ctx.font = font(22, 600);
      ctx.fillText(fit(ctx, t.name, L.w - 40 - rw - 16), L.x + 34, y + 28);
      // 비율 막대 (이름 아래)
      ctx.fillStyle = C.line;
      ctx.fillRect(L.x + 34, y + 42, L.w - 34, 6);
      ctx.fillStyle = C.bar;
      ctx.fillRect(L.x + 34, y + 42, Math.max(3, (L.w - 34) * t.share), 6);
    });

    // 바닥글
    ctx.fillStyle = C.muted;
    ctx.font = font(16);
    ctx.fillText(d.footer, PAD, H - 30);
    if (d.giftNote) {
      ctx.textAlign = "right";
      ctx.fillText(d.giftNote, W - PAD, H - 30);
      ctx.textAlign = "left";
    }
    return canvas;
  };

  SST.SHARE_SIZE = { W, H };
})();
