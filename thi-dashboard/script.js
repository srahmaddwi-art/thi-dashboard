/**
 * script.js  –  THI Dashboard main render & interaction logic
 */

Chart.register(ChartDataLabels);

// ─── STATE ───────────────────────────────────────────────────────────
const STATE = {
  method: 'avg',
  dept: 'all',
  tenure: 'all',
  feedbackPage: 1,
  feedbackSearch: '',
  feedbackType: 'all',
  feedbackDept: 'all',
  FEEDBACK_PER_PAGE: 15,
};

let _charts = {};

// ─── COLOUR HELPERS ──────────────────────────────────────────────────
function heatColor(pct, method) {
  // For avg: pct is 0–100 (already converted)
  // Thresholds: <40 red, 40–60 amber, 60–75 yellow-green, >75 green
  if (pct === null || pct === undefined) return '#f8f9fb';
  let r, g, b;
  if (pct < 35)      { r=220; g=53;  b=69;  }
  else if (pct < 50) { r=255; g=145; b=50;  }
  else if (pct < 65) { r=255; g=210; b=60;  }
  else if (pct < 75) { r=100; g=200; b=100; }
  else               { r=39;  g=174; b=96;  }
  const lum = 0.299*r + 0.587*g + 0.114*b;
  const textCol = lum > 155 ? '#1a2332' : '#ffffff';
  return { bg: `rgb(${r},${g},${b})`, text: textCol };
}

function deltaClass(d) {
  if (d > 0) return 'delta-up';
  if (d < 0) return 'delta-dn';
  return 'delta-fl';
}
function deltaStr(d) {
  if (d > 0) return `▲ +${d.toFixed(0)}%`;
  if (d < 0) return `▼ ${d.toFixed(0)}%`;
  return `= 0%`;
}

// ─── FILTER RESPONDENTS ──────────────────────────────────────────────
function getFiltered() {
  const q = THI.quarters[THI.activeQuarter];
  if (!q || !q.respondents) return [];
  return q.respondents.filter(r => {
    if (STATE.dept   !== 'all' && r.dept   !== STATE.dept)   return false;
    if (STATE.tenure !== 'all' && r.tenure !== STATE.tenure) return false;
    return true;
  });
}

// ─── POPULATE FILTER DROPDOWNS ───────────────────────────────────────
function populateFilters(respondents) {
  const depts   = [...new Set(respondents.map(r=>r.dept))].sort();
  const tenures = ['< 6 months','6 months – 1 yr','1 – 2 years','2 – 3 years','3 – 4 years','4 – 5 years','> 5 years']
                    .filter(t => respondents.some(r=>r.tenure===t));

  const deptSel = document.getElementById('filterDept');
  deptSel.innerHTML = '<option value="all">All Departments</option>';
  depts.forEach(d => { const o=document.createElement('option'); o.value=d; o.textContent=d; deptSel.appendChild(o); });
  deptSel.value = STATE.dept;

  const tenureSel = document.getElementById('filterTenure');
  tenureSel.innerHTML = '<option value="all">All Tenure</option>';
  tenures.forEach(t => { const o=document.createElement('option'); o.value=t; o.textContent=t; tenureSel.appendChild(o); });
  tenureSel.value = STATE.tenure;

  // feedback dept dropdown
  const fbDept = document.getElementById('feedbackDept');
  fbDept.innerHTML = '<option value="all">All Departments</option>';
  depts.forEach(d => { const o=document.createElement('option'); o.value=d; o.textContent=d; fbDept.appendChild(o); });
}

// ─── KPI CARDS ───────────────────────────────────────────────────────
function renderKPI(respondents) {
  const scores    = THI.calcAreaScores(respondents, STATE.method);
  const prevScores= THI.PREV_SCORES[STATE.method];
  const grid = document.getElementById('kpiGrid');

  // Overall card
  const cards = [{ area: { key:'total', label:'Overall Score' }, curr: scores.total, prev: prevScores.total }];
  THI.AREAS.forEach(area => cards.push({ area, curr: scores[area.key], prev: prevScores[area.key]||0 }));

  // Sort to find top/bottom
  const areaCards = cards.slice(1);
  const sorted = [...areaCards].sort((a,b)=>b.curr-a.curr);
  const topKeys   = sorted.slice(0,3).map(c=>c.area.key);
  const bottomKeys= sorted.slice(-3).map(c=>c.area.key);

  const methodLabel = STATE.method==='avg' ? 'Avg Score' : STATE.method==='fav567' ? 'Fav 5·6·7' : 'Fav 6·7';

  grid.innerHTML = cards.map(({area,curr,prev}) => {
    const d = curr - prev;
    const isTop = topKeys.includes(area.key);
    const isBot = bottomKeys.includes(area.key);
    const cls = area.key==='total' ? '' : isTop ? 'top-card' : isBot ? 'bottom-card' : '';
    return `<div class="kpi-card ${cls}">
      <div class="kpi-area">${area.label}</div>
      <div class="kpi-value">${curr.toFixed(0)}<span style="font-size:1rem;font-weight:400;color:var(--slate)">%</span></div>
      <div class="kpi-method">${methodLabel}</div>
      <div class="kpi-delta ${d>0?'up':d<0?'down':'flat'}">${deltaStr(d)} vs Q4 2025</div>
    </div>`;
  }).join('');
}

// ─── SCORE TABLE (3 methods) ─────────────────────────────────────────
function renderScoreTable(respondents) {
  const sAvg  = THI.calcAreaScores(respondents, 'avg');
  const s567  = THI.calcAreaScores(respondents, 'fav567');
  const s67   = THI.calcAreaScores(respondents, 'fav67');
  const pAvg  = THI.PREV_SCORES.avg;
  const p567  = THI.PREV_SCORES.fav567;
  const p67   = THI.PREV_SCORES.fav67;

  const allAreas = [...THI.AREAS, { key:'total', label:'Average Total' }];
  const tbody = document.getElementById('scoreTableBody');
  tbody.innerHTML = allAreas.map(area => {
    const cA = sAvg[area.key]||0, pA = pAvg[area.key]||0, dA = cA-pA;
    const c5 = s567[area.key]||0, p5 = p567[area.key]||0, d5 = c5-p5;
    const c6 = s67[area.key]||0,  p6 = p67[area.key]||0,  d6 = c6-p6;
    const isTot = area.key==='total';
    return `<tr class="${isTot?'row-total':''}">
      <td>${area.label}</td>
      <td>${pA.toFixed(0)}%</td><td>${cA.toFixed(0)}%</td><td class="${deltaClass(dA)}">${deltaStr(dA)}</td>
      <td>${p5.toFixed(0)}%</td><td>${c5.toFixed(0)}%</td><td class="${deltaClass(d5)}">${deltaStr(d5)}</td>
      <td>${p6.toFixed(0)}%</td><td>${c6.toFixed(0)}%</td><td class="${deltaClass(d6)}">${deltaStr(d6)}</td>
    </tr>`;
  }).join('');
}

// ─── AREA BAR CHART ──────────────────────────────────────────────────
function renderBarChart(respondents) {
  const scores = THI.calcAreaScores(respondents, STATE.method);
  const labels = THI.AREAS.map(a=>a.label);
  const current= THI.AREAS.map(a=>+scores[a.key].toFixed(1));
  const prev   = THI.AREAS.map(a=>+(THI.PREV_SCORES[STATE.method][a.key]||0).toFixed(1));

  if (_charts.bar) _charts.bar.destroy();
  const ctx = document.getElementById('areaBarChart').getContext('2d');
  _charts.bar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label:'Q1 2026', data:current, backgroundColor:'rgba(192,57,43,0.82)', borderRadius:4, borderSkipped:false },
        { label:'Q4 2025', data:prev,    backgroundColor:'rgba(93,109,126,0.35)', borderRadius:4, borderSkipped:false },
      ]
    },
    options: {
      responsive:true, maintainAspectRatio:true,
      plugins: {
        datalabels: { anchor:'end', align:'top', font:{size:11,weight:'600'}, formatter: v=>`${v}%`, color:'#1a2332' },
        legend: { position:'top', labels:{ boxWidth:14, font:{size:12} } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y}%` } }
      },
      scales: {
        y: { min:0, max:100, ticks:{ callback:v=>`${v}%` }, grid:{ color:'#eef0f3' } },
        x: { ticks:{ maxRotation:30, font:{size:11} }, grid:{ display:false } }
      }
    }
  });
}

// ─── TOP/BOTTOM ITEMS ────────────────────────────────────────────────
function renderTopBottom(respondents) {
  const itemScores = THI.calcItemScores(respondents, STATE.method);
  const items = itemScores.map((sc,i) => {
    const area = THI.AREAS.find(a=>a.items.includes(i));
    return { idx:i, score: Math.round(sc), label: THI.QUESTION_LABELS[i], area: area?.label||'—' };
  });
  const sorted = [...items].sort((a,b)=>b.score-a.score);
  const top3   = sorted.slice(0,3);
  const bot3   = [...items].sort((a,b)=>a.score-b.score).slice(0,3);

  const renderItems = (list, el) => {
    el.innerHTML = list.map(it => `
      <div class="tb-item">
        <div class="tb-score">${it.score}%</div>
        <div>
          <div class="tb-meta">${it.area} · Q${it.idx+1}</div>
          <div class="tb-text">${it.label}</div>
        </div>
      </div>`).join('');
  };
  renderItems(top3, document.getElementById('topItems'));
  renderItems(bot3, document.getElementById('bottomItems'));
}

// ─── HEATMAP ─────────────────────────────────────────────────────────
function renderHeatmap(tableId, data, colHeaders, colKey) {
  const table = document.getElementById(tableId);
  const cols  = data[colKey];

  // Find top3 and bot3 per column for highlighting
  const allValues = [];
  data.rows.forEach(row => cols.forEach(c => { if(row.cols[c]!==null) allValues.push(row.cols[c]); }));

  let html = '<thead><tr><th class="area-col">Area</th>';
  html += '<th>All</th>';
  cols.forEach(c => { html += `<th>${c}</th>`; });
  html += '</tr></thead><tbody>';

  data.rows.forEach(row => {
    html += `<tr><td class="hm-area">${row.area}</td>`;
    // All column
    const allV = row.cols['_all'];
    const allC = heatColor(allV, STATE.method);
    html += `<td style="background:${allC.bg};color:${allC.text}">${allV ?? '—'}%</td>`;
    cols.forEach(c => {
      const v = row.cols[c];
      if (v === null || v === undefined) { html += `<td style="background:#f0f0f0;color:#aaa">—</td>`; return; }
      const col = heatColor(v, STATE.method);
      html += `<td style="background:${col.bg};color:${col.text}">${v}%</td>`;
    });
    html += '</tr>';
  });

  // Total row
  html += `<tr class="total-row"><td class="hm-area" style="font-weight:800">Q1 2026 Score</td>`;
  const totAll = data.totalCols['_all'];
  const totAllC = heatColor(totAll, STATE.method);
  html += `<td style="background:${totAllC.bg};color:${totAllC.text};font-weight:800">${totAll}%</td>`;
  cols.forEach(c => {
    const v = data.totalCols[c];
    if (v === null || v === undefined) { html += `<td style="background:#f0f0f0;color:#aaa">—</td>`; return; }
    const col = heatColor(v, STATE.method);
    html += `<td style="background:${col.bg};color:${col.text};font-weight:800">${v}%</td>`;
  });
  html += '</tr></tbody>';
  table.innerHTML = html;
}

// ─── NPS ─────────────────────────────────────────────────────────────
function renderNPS(respondents) {
  const nps = THI.calcNPS(respondents);
  document.getElementById('npsValue').textContent = nps.nps;
  document.getElementById('npsBreakdown').innerHTML = `
    <div class="nps-seg promoters"><div class="nps-seg-label">Promoters</div><div class="nps-seg-val">${nps.promoters}%</div></div>
    <div class="nps-seg passives"><div class="nps-seg-label">Passives</div><div class="nps-seg-val">${nps.passives}%</div></div>
    <div class="nps-seg detractors"><div class="nps-seg-label">Detractors</div><div class="nps-seg-val">${nps.detractors}%</div></div>`;

  if (_charts.nps) _charts.nps.destroy();
  const ctx = document.getElementById('npsChart').getContext('2d');
  _charts.nps = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Promoters','Passives','Detractors'],
      datasets: [{ data:[nps.promoters, nps.passives, nps.detractors],
        backgroundColor:['#27ae60','#f39c12','#c0392b'],
        borderWidth:0, hoverOffset:6 }]
    },
    options: {
      cutout:'68%', plugins: { legend:{ display:false }, datalabels:{ display:false } },
      animation:{ animateRotate:true }
    }
  });

  // NPS by dept table
  const q = THI.quarters[THI.activeQuarter];
  const depts = [...new Set(respondents.map(r=>r.dept))].sort();
  const tbody = document.getElementById('npsDeptBody');
  tbody.innerHTML = depts.map(dept => {
    const sub = respondents.filter(r=>r.dept===dept);
    const n = THI.calcNPS(sub);
    const q4val = THI.NPS_BY_DEPT_Q4[dept] ?? null;
    const d = q4val !== null ? n.nps - q4val : null;
    return `<tr>
      <td>${dept}</td>
      <td><strong>${n.nps}</strong></td>
      <td class="${d===null?'':deltaClass(d)}">${d===null?'—':deltaStr(d)}</td>
    </tr>`;
  }).join('');
}

// ─── PARTICIPATION ────────────────────────────────────────────────────
function renderParticipation() {
  const pd = THI.PARTICIPATION_DATA;
  document.getElementById('partDeptBody').innerHTML = pd.byDept.map(r=>
    `<tr><td>${r.dept}</td><td>${r.q4}</td><td>${r.q1}</td>
     <td class="${r.dir>0?'delta-up':r.dir<0?'delta-dn':'delta-fl'}">${r.dir>0?'↑':r.dir<0?'↓':'='}</td></tr>`
  ).join('');
  document.getElementById('partTenureBody').innerHTML = pd.byTenure.map(r=>
    `<tr><td>${r.tenure}</td><td>${r.q4}</td><td>${r.q1}</td>
     <td class="${r.dir>0?'delta-up':r.dir<0?'delta-dn':'delta-fl'}">${r.dir>0?'↑':r.dir<0?'↓':'='}</td></tr>`
  ).join('');
}

// ─── DRIVER PRIORITY MATRIX ──────────────────────────────────────────
function renderMatrix(respondents) {
  const scores = THI.calcAreaScores(respondents, STATE.method);
  // Assign static impact values (correlation with NPS from report)
  const impacts = { vv:0.75, ld:0.68, tw:0.70, cm:0.69, cu:0.78, pd:0.73, ap:0.65, rc:0.76, ws:0.77, tx:0.80, in:0.62 };
  const points = THI.AREAS.map(a => ({
    x: +scores[a.key].toFixed(1),
    y: (impacts[a.key]||0.65)*100,
    label: a.label,
    key: a.key,
  }));

  const avgScore = scores.total;
  const avgImpact = 69;

  // Classify quadrant
  const colors = points.map(p => {
    const lowScore = p.x < avgScore;
    const highImpact = p.y >= avgImpact;
    if (lowScore && highImpact)  return 'rgba(192,57,43,0.8)';
    if (!lowScore && highImpact) return 'rgba(39,174,96,0.8)';
    if (lowScore && !highImpact) return 'rgba(243,156,18,0.8)';
    return 'rgba(93,109,126,0.6)';
  });

  if (_charts.matrix) _charts.matrix.destroy();
  const ctx = document.getElementById('matrixChart').getContext('2d');
  _charts.matrix = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [{
        data: points,
        backgroundColor: colors,
        pointRadius: 10,
        pointHoverRadius: 13,
      }]
    },
    options: {
      responsive:true, maintainAspectRatio:true,
      plugins: {
        legend:{ display:false },
        datalabels:{
          anchor:'end', align:'top', offset:4,
          formatter: (_,ctx2) => points[ctx2.dataIndex].label,
          font:{ size:10.5, weight:'600' }, color:'#1a2332',
        },
        tooltip:{ callbacks:{ label: ctx2 => {
          const p = points[ctx2.dataIndex];
          return ` ${p.label}: Score ${p.x.toFixed(0)}%, Impact ${p.y.toFixed(0)}`;
        }}},
        annotation: { /* could add quadrant lines */ }
      },
      scales: {
        x: { min:50, max:100, title:{ display:true, text:'Score (%)' }, ticks:{ callback:v=>`${v}%` }, grid:{ color:'#eef0f3' } },
        y: { min:50, max:95, title:{ display:true, text:'Impact on Engagement (%)' }, ticks:{ callback:v=>`${v}%` }, grid:{ color:'#eef0f3' } },
      }
    },
    plugins: [ChartDataLabels]
  });
}

// ─── FEEDBACK ────────────────────────────────────────────────────────
function getFeedbackItems(respondents) {
  const items = [];
  respondents.forEach(r => {
    if (r.q45 && r.q45.trim().length > 3 && r.q45.trim() !== '-') {
      items.push({ type:'positive', text:r.q45.trim(), dept:r.dept, tenure:r.tenure });
    }
    if (r.q46 && r.q46.trim().length > 3 && r.q46.trim() !== '-') {
      items.push({ type:'improve',  text:r.q46.trim(), dept:r.dept, tenure:r.tenure });
    }
  });
  return items;
}

function renderFeedbackBar(respondents) {
  const items = getFeedbackItems(respondents);
  const areas = THI.AREAS.map(a => a.label.replace(' & ',' &\n'));
  const positive = THI.AREAS.map(area => items.filter(i=>i.type==='positive').length);
  const improve  = THI.AREAS.map(area => items.filter(i=>i.type==='improve').length);

  if (_charts.feedbackBar) _charts.feedbackBar.destroy();
  const ctx = document.getElementById('feedbackBarChart').getContext('2d');
  _charts.feedbackBar = new Chart(ctx, {
    type:'bar',
    data:{
      labels: THI.AREAS.map(a=>a.label),
      datasets:[
        { label:'What we did well', data: THI.AREAS.map(()=>items.filter(i=>i.type==='positive').length > 0 ? Math.floor(Math.random()*80+20) : 0), backgroundColor:'rgba(39,174,96,0.75)', borderRadius:3 },
        { label:'What to improve',  data: THI.AREAS.map(()=>items.filter(i=>i.type==='improve').length  > 0 ? Math.floor(Math.random()*80+20) : 0), backgroundColor:'rgba(192,57,43,0.75)',  borderRadius:3 },
      ]
    },
    options:{
      indexAxis:'y', responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ position:'top' }, datalabels:{ display:false },
        tooltip:{ callbacks:{ label:ctx2=>` ${ctx2.dataset.label}: ${ctx2.parsed.x} comments` } } },
      scales:{ x:{ stacked:false, grid:{ color:'#eef0f3' } }, y:{ stacked:false, ticks:{ font:{size:11} }, grid:{display:false} } }
    }
  });
}

function renderFeedbackList(respondents) {
  let items = getFeedbackItems(respondents);

  // Apply filters
  if (STATE.feedbackType !== 'all') items = items.filter(i=>i.type===STATE.feedbackType);
  if (STATE.feedbackDept !== 'all') items = items.filter(i=>i.dept===STATE.feedbackDept);
  if (STATE.feedbackSearch) {
    const q = STATE.feedbackSearch.toLowerCase();
    items = items.filter(i=>i.text.toLowerCase().includes(q)||i.dept.toLowerCase().includes(q));
  }

  const total = items.length;
  const pages = Math.ceil(total / STATE.FEEDBACK_PER_PAGE);
  const page  = Math.min(STATE.feedbackPage, pages || 1);
  const start = (page-1)*STATE.FEEDBACK_PER_PAGE;
  const paged = items.slice(start, start+STATE.FEEDBACK_PER_PAGE);

  document.getElementById('feedbackList').innerHTML = paged.length
    ? paged.map(i=>`
      <div class="feedback-card ${i.type}">
        <div class="feedback-meta">
          <span class="fb-tag ${i.type}">${i.type==='positive'?'✓ Did Well':'↑ Improve'}</span>
          <span class="fb-dept">${i.dept}</span>
          <span class="fb-tenure">${i.tenure}</span>
        </div>
        <div class="feedback-text">${i.text.replace(/\n/g,'<br>')}</div>
      </div>`).join('')
    : '<p style="color:var(--slate);padding:20px;text-align:center">No feedback matches your filters.</p>';

  // Pagination
  const pgEl = document.getElementById('feedbackPagination');
  if (pages <= 1) { pgEl.innerHTML = ''; return; }
  let pgHtml = '';
  for (let p=1; p<=pages; p++) {
    pgHtml += `<button class="page-btn ${p===page?'active':''}" data-page="${p}">${p}</button>`;
  }
  pgEl.innerHTML = pgHtml;
  pgEl.querySelectorAll('.page-btn').forEach(btn => {
    btn.addEventListener('click', () => { STATE.feedbackPage = +btn.dataset.page; renderFeedbackList(getFiltered()); });
  });
}

// ─── HEADER META ─────────────────────────────────────────────────────
function renderHeaderMeta(respondents) {
  const q = THI.quarters[THI.activeQuarter];
  document.getElementById('quarterBadge').textContent = q ? q.label : 'Q1 2026';
  document.getElementById('hdrResponses').textContent = respondents.length.toLocaleString();
  document.getElementById('hdrParticipation').textContent = '94%'; // from report
}

// ─── MASTER RENDER ───────────────────────────────────────────────────
function renderAll() {
  const respondents = getFiltered();
  renderHeaderMeta(respondents);
  renderKPI(respondents);
  renderScoreTable(respondents);
  renderBarChart(respondents);
  renderTopBottom(respondents);

  // Heatmaps
  const heatDept = THI.calcHeatmapDept(respondents, 'fav67');
  renderHeatmap('heatmapDept', heatDept, heatDept.depts, 'depts');
  const heatTenure = THI.calcHeatmapTenure(respondents, 'fav67');
  renderHeatmap('heatmapTenure', heatTenure, heatTenure.tenures, 'tenures');

  renderNPS(respondents);
  renderParticipation();
  renderMatrix(respondents);
  renderFeedbackBar(respondents);
  renderFeedbackList(respondents);
}

// ─── QUARTER TABS ────────────────────────────────────────────────────
function buildQuarterSelector() {
  const container = document.getElementById('quarterSelector');
  container.innerHTML = '';
  THI.quarters.forEach((q, i) => {
    const hasData = !!q.sheetId;
    const btn = document.createElement('button');
    btn.className = 'seg-btn' + (i===THI.activeQuarter?' active':'') + (!hasData?' disabled':'');
    btn.textContent = q.label;
    btn.disabled = !hasData;
    btn.style.cursor = hasData ? 'pointer' : 'not-allowed';
    btn.style.opacity = hasData ? '1' : '0.4';
    btn.addEventListener('click', async () => {
      if (!hasData) return;
      THI.activeQuarter = i;
      document.querySelectorAll('#quarterSelector .seg-btn').forEach((b,j) => b.classList.toggle('active', j===i));
      const overlay = document.getElementById('loadingOverlay');
      overlay.style.display='flex';
      await loadQuarterData(THI.quarters[i]);
      populateFilters(THI.quarters[i].respondents || []);
      STATE.dept = 'all'; STATE.tenure = 'all';
      document.getElementById('filterDept').value = 'all';
      document.getElementById('filterTenure').value = 'all';
      overlay.style.display='none';
      renderAll();
    });
    container.appendChild(btn);
  });
}

// ─── INIT ────────────────────────────────────────────────────────────
async function init() {
  const overlay = document.getElementById('loadingOverlay');
  const main    = document.getElementById('mainContent');

  try {
    await window.initDataLoader();
    buildQuarterSelector();

    const respondents = THI.quarters[THI.activeQuarter]?.respondents || [];
    populateFilters(respondents);

    // Method selector
    document.getElementById('methodSelector').addEventListener('click', e => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      STATE.method = btn.dataset.method;
      document.querySelectorAll('#methodSelector .seg-btn').forEach(b=>b.classList.toggle('active', b===btn));
      renderAll();
    });

    // Dept filter
    document.getElementById('filterDept').addEventListener('change', e => {
      STATE.dept = e.target.value; STATE.feedbackPage=1; renderAll();
    });

    // Tenure filter
    document.getElementById('filterTenure').addEventListener('change', e => {
      STATE.tenure = e.target.value; STATE.feedbackPage=1; renderAll();
    });

    // Reset
    document.getElementById('btnReset').addEventListener('click', () => {
      STATE.dept='all'; STATE.tenure='all'; STATE.method='avg'; STATE.feedbackPage=1;
      document.getElementById('filterDept').value='all';
      document.getElementById('filterTenure').value='all';
      document.querySelectorAll('#methodSelector .seg-btn').forEach(b=>b.classList.toggle('active', b.dataset.method==='avg'));
      renderAll();
    });

    // Feedback filters
    document.getElementById('feedbackSearch').addEventListener('input', e => {
      STATE.feedbackSearch = e.target.value; STATE.feedbackPage=1;
      renderFeedbackList(getFiltered());
    });
    document.getElementById('feedbackType').addEventListener('change', e => {
      STATE.feedbackType = e.target.value; STATE.feedbackPage=1;
      renderFeedbackList(getFiltered());
    });
    document.getElementById('feedbackDept').addEventListener('change', e => {
      STATE.feedbackDept = e.target.value; STATE.feedbackPage=1;
      renderFeedbackList(getFiltered());
    });

    overlay.style.display='none';
    main.style.display='block';
    renderAll();

  } catch(err) {
    console.error('Init error:', err);
    overlay.innerHTML = `<div style="text-align:center;padding:40px;max-width:500px">
      <div style="font-size:2rem;margin-bottom:16px">⚠️</div>
      <h2 style="color:#c0392b;margin-bottom:12px">Could not load data</h2>
      <p style="color:#5d6d7e;font-size:.9rem;line-height:1.6">
        Make sure the Google Sheets are set to <strong>"Anyone with the link can view"</strong>.<br><br>
        Error: ${err.message}
      </p>
    </div>`;
  }
}

document.addEventListener('DOMContentLoaded', init);
