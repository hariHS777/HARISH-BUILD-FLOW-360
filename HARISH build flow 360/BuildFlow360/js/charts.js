/**
 * BUILDFLOW 360 — Pure Canvas & SVG Interactive Chart Engine
 * Renders crisp responsive charts with zero external dependency fragility.
 */
(function () {
  function drawBarChart(canvasId, { labels = [], datasets = [] }) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(300, rect.width || 560);
    const height = Math.max(220, rect.height || 260);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const pad = { top: 26, right: 20, bottom: 38, left: 50 };
    const chartW = width - pad.left - pad.right;
    const chartH = height - pad.top - pad.bottom;

    const allVals = datasets.flatMap((d) => d.data);
    const maxVal = Math.max(10, ...allVals) * 1.18;

    // Gridlines
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#64748B';
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (chartH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();
      const val = Math.round(maxVal * (1 - i / 4));
      ctx.fillText(val >= 100 ? `₹${val}L` : `${val}`, 8, y + 4);
    }

    const groupW = chartW / Math.max(1, labels.length);
    const barW = Math.min(24, (groupW * 0.65) / Math.max(1, datasets.length));

    labels.forEach((lbl, idx) => {
      const groupX = pad.left + idx * groupW + groupW / 2;
      datasets.forEach((ds, dsIdx) => {
        const val = ds.data[idx] || 0;
        const barH = (val / maxVal) * chartH;
        const offset = (dsIdx - (datasets.length - 1) / 2) * (barW + 4);
        const x = groupX + offset - barW / 2;
        const y = pad.top + chartH - barH;

        ctx.fillStyle = ds.color || '#2563EB';
        roundRect(ctx, x, y, barW, barH, 5);
        ctx.fill();
      });

      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, groupX, height - 14);
    });
    ctx.textAlign = 'left';
  }

  function drawDonutChart(containerId, items = []) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const total = items.reduce((s, i) => s + i.value, 0) || 1;
    const size = 180;
    const cx = size / 2;
    const cy = size / 2;
    const r = 64;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    const arcs = items
      .map((item) => {
        const dash = (item.value / total) * circ;
        const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="transparent" stroke="${item.color}" stroke-width="20" stroke-dasharray="${dash} ${circ - dash}" stroke-dashoffset="${-offset}" />`;
        offset += dash;
        return seg;
      })
      .join('');

    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:24px;flex-wrap:wrap;justify-content:center;">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)">
          ${arcs}
        </svg>
        <div style="display:flex;flex-direction:column;gap:10px;min-width:160px;">
          ${items
            .map(
              (item) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:0.84rem;">
              <span style="display:inline-flex;align-items:center;gap:8px;">
                <span style="width:10px;height:10px;border-radius:3px;background:${item.color};display:inline-block;"></span>
                ${item.label}
              </span>
              <strong>${item.value}</strong>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawLineTrendChart(canvasId, { labels = [], datasets = [] }) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(300, rect.width || 540);
    const height = Math.max(220, rect.height || 260);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const pad = { top: 24, right: 20, bottom: 38, left: 52 };
    const chartW = width - pad.left - pad.right;
    const chartH = height - pad.top - pad.bottom;
    const allVals = datasets.flatMap((d) => d.data);
    const maxVal = Math.max(10, ...allVals) * 1.18;

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#64748B';
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (chartH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();
      const val = Math.round(maxVal * (1 - i / 4));
      ctx.fillText(`₹${val}L`, 6, y + 4);
    }

    const stepX = chartW / Math.max(1, labels.length - 1);
    datasets.forEach((ds) => {
      ctx.strokeStyle = ds.color || '#2563EB';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ds.data.forEach((val, idx) => {
        const x = pad.left + idx * stepX;
        const y = pad.top + chartH - (val / maxVal) * chartH;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.fillStyle = ds.color || '#2563EB';
      ds.data.forEach((val, idx) => {
        const x = pad.left + idx * stepX;
        const y = pad.top + chartH - (val / maxVal) * chartH;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    labels.forEach((lbl, idx) => {
      ctx.fillText(lbl, pad.left + idx * stepX, height - 14);
    });
    ctx.textAlign = 'left';
  }

  function drawProgressBarsChart(containerId, items = []) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = items
      .map(
        (item) => `
      <div style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;font-size:0.83rem;font-weight:600;margin-bottom:5px;gap:8px;">
          <span>${item.label}</span>
          <span style="color:${item.color || 'var(--electric-blue)'};">${item.valueLabel}</span>
        </div>
        <div class="progress-track" style="height:9px;">
          <div class="progress-fill" style="width:${Math.min(100, Math.max(0, item.pct))}%;background:${item.color || 'linear-gradient(90deg, var(--electric-blue), var(--cyan))'};"></div>
        </div>
      </div>`
      )
      .join('');
  }

  window.bfCharts = { drawBarChart, drawDonutChart, drawLineTrendChart, drawProgressBarsChart };
})();
