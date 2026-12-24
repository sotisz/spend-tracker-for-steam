// 연도별 실제 결제 금액 막대 차트 (외부 라이브러리 없이 SVG로 그림)
(() => {
  const SST = (window.SST = window.SST || {});
  const NS = "http://www.w3.org/2000/svg";
  const BAR = "#4a9fd8"; // 어두운 배경(#1b2838) 대비 검증한 색

  function svg(tag, attrs = {}) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  }

  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }

  // 위쪽 모서리만 4px 둥근 막대
  function barPath(x, y, w, base, r) {
    const h = base - y;
    if (h <= 0) return "";
    r = Math.min(r, w / 2, h);
    return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${base}Z`;
  }

  /**
   * data: [{ label, value }] (시간순), fmt: 금액 표시 함수
   */
  SST.barChart = function barChart(data, fmt, onSelect) {
    const W = 680, H = 230;
    const m = { top: 24, right: 8, bottom: 28, left: 56 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;

    const max = Math.max(0, ...data.map((d) => d.value));
    const step = niceStep(max / 4);
    const top = Math.max(step, Math.ceil(max / step) * step);
    const yOf = (v) => m.top + ih - (Math.max(v, 0) / top) * ih;
    const base = m.top + ih;

    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "sst-chart", role: "img", "aria-label": SST.t("chartLabel") });

    // 가로 눈금선 + 축 라벨 (흐리게)
    const compact = new Intl.NumberFormat(SST.locale, { notation: "compact", maximumFractionDigits: 1 });
    for (let v = 0; v <= top + 1e-9; v += step) {
      const y = yOf(v);
      root.append(svg("line", { x1: m.left, x2: W - m.right, y1: y, y2: y, class: v === 0 ? "sst-axis" : "sst-grid" }));
      const t = svg("text", { x: m.left - 8, y: y + 4, "text-anchor": "end", class: "sst-tick" });
      t.textContent = compact.format(v);
      root.append(t);
    }

    const n = data.length;
    const slot = iw / Math.max(n, 1);
    const bw = Math.max(2, Math.min(56, slot * 0.6));
    const showValues = n <= 8; // 막대가 많으면 값은 마우스를 올렸을 때만
    // 연도 라벨은 겹치지 않게 간격을 두고, 가장 최근 연도는 항상 표시
    const labelEvery = Math.max(1, Math.ceil(n / Math.floor(iw / 44)));

    const tip = document.createElement("div");
    tip.className = "sst-tip";
    tip.hidden = true;

    data.forEach((d, i) => {
      const cx = m.left + slot * i + slot / 2;
      const x = cx - bw / 2;
      const y = yOf(d.value);

      const g = svg("g", { class: "sst-bar", tabindex: "0", "aria-label": `${SST.t("chartYear", { y: d.label })} ${fmt(d.value)}` });
      g.append(svg("path", { d: barPath(x, y, bw, base, 4), fill: BAR }));
      // 막대보다 넓은 투명 영역으로 마우스 올리기 쉽게
      g.append(svg("rect", { x: m.left + slot * i, y: m.top, width: slot, height: ih, fill: "transparent" }));

      if ((n - 1 - i) % labelEvery === 0) {
        const label = svg("text", { x: cx, y: H - 8, "text-anchor": "middle", class: "sst-tick" });
        label.textContent = d.label;
        root.append(label);
      }

      if (showValues && d.value > 0) {
        const v = svg("text", { x: cx, y: y - 6, "text-anchor": "middle", class: "sst-val" });
        v.textContent = compact.format(d.value);
        root.append(v);
      }

      const show = () => {
        tip.textContent = "";
        const b = document.createElement("strong");
        b.textContent = SST.t("chartYear", { y: d.label });
        tip.append(b, document.createElement("br"), SST.t("chartTip", { v: fmt(d.value) }));
        tip.hidden = false;
        const box = root.getBoundingClientRect();
        const scale = box.width / W || 1;
        // 맨 왼쪽·오른쪽 막대에서도 말풍선이 패널 밖으로 나가지 않게
        const half = tip.offsetWidth / 2;
        tip.style.left = `${Math.min(Math.max(cx * scale, half), box.width - half)}px`;
        tip.style.top = `${y * scale}px`;
        g.classList.add("is-hover");
      };
      const hide = () => {
        tip.hidden = true;
        g.classList.remove("is-hover");
      };
      if (onSelect) {
        g.setAttribute("role", "button");
        g.addEventListener("click", () => onSelect(d.label));
        g.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            onSelect(d.label);
          }
        });
      }
      g.addEventListener("mouseenter", show);
      g.addEventListener("focus", show);
      g.addEventListener("mouseleave", hide);
      g.addEventListener("blur", hide);
      root.append(g);
    });

    const wrap = document.createElement("div");
    wrap.className = "sst-chartwrap";
    wrap.append(root, tip);
    return wrap;
  };
})();
