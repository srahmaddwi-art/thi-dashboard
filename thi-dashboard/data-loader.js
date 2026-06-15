/**
 * data-loader.js
 * Reads the "Data Source" registry sheet, then fetches each quarter's
 * raw response sheet as CSV and parses it into a structured object.
 *
 * Structure of registry sheet (16o2IieEb1g41BvG18EJyF8jfmVWxl73Dlu8BXmjgsJs):
 *   A: Quarter label  (Quarter 1, Quarter 2, …)
 *   B: Google Sheets URL of the response file
 *
 * The response sheet has columns:
 *   A: Timestamp
 *   B: Email
 *   C: (blank)
 *   D: Office Location
 *   E: Team (department)
 *   F: Tenure
 *   G–AT: Q1–Q44 (numeric 1–7)
 *   AU: Q45 open-ended "did well"
 *   AV: Q46 open-ended "improve"
 */

const REGISTRY_SHEET_ID = '16o2IieEb1g41BvG18EJyF8jfmVWxl73Dlu8BXmjgsJs';
const REGISTRY_GID      = '0';  // first tab

// ─── QUESTION METADATA ───────────────────────────────────────────────
const AREAS = [
  { key:'vv',  label:'Vision & Values',          items:[0,1,2,3] },
  { key:'ld',  label:'Leadership',               items:[4,5,6,7,8] },
  { key:'tw',  label:'Teamwork',                 items:[9,10,11,12] },
  { key:'cm',  label:'Communication',            items:[13,14,15,16] },
  { key:'cu',  label:'Culture',                  items:[17,18,19,20] },
  { key:'pd',  label:'Personal Development',     items:[21,22,23,24] },
  { key:'ap',  label:'Accountability & Performance', items:[25,26,27,28,29] },
  { key:'rc',  label:'Recognition',              items:[30,31,32,33] },
  { key:'ws',  label:'Workplace Support',        items:[34,35,36] },
  { key:'in',  label:'Integrity',                items:[37,38,39] },
  { key:'tx',  label:'Timmy Experience',         items:[40,41,42] },
];

const QUESTION_LABELS = [
  // Vision & Values (0–3)
  'I believe in the vision and value of IDN',
  'I believe that my work brings positive impacts on the organization',
  'I believe that IDN brings positive impacts on the society',
  'I believe that IDN has an impactful vision and values',
  // Leadership (4–8)
  'I believe in the top management team (BOD and Head) to grow IDN',
  'My direct supervisor set the right examples and demands',
  'Top management team create an environment where everyone feel valued, trusted, and respected',
  'I believe that my direct supervisor has the capability to reach the OKR',
  'I have shown leadership characteristics in my role and in my team',
  // Teamwork (9–12)
  'I am part of a psychologically-safe team',
  'I am part of an effective and productive team working together to achieve OKR',
  'I believe I am a good team player and put the team\'s interests above my own',
  'I believe Timmy in IDN has good teamwork with their own team and other teams',
  // Communication (13–16)
  'I feel that my teammates and I are able to communicate effectively and respectfully',
  'I am able to communicate effectively with other Timmys (even with leaders)',
  'My direct supervisor is a reliable and helpful source of information for me',
  'I receive sufficient information on matters that affects me (OKR, company policies)',
  // Culture (17–20)
  'I believe in IDN Culture (Integrity, Growth, Inclusive)',
  'The culture of IDN makes me feel accepted, valued, and respected',
  'I demonstrate Timmyness consistently in my day-to-day work',
  'I like the passion, energy, positivity, and enthusiasm that Timmys in IDN have',
  // Personal Development (21–24)
  'I believe that I have a growth mindset',
  'My current role in IDN makes me learn new things and grow to become a better person',
  'IDN provides me with development opportunity that helps me grow as an individual',
  'I believe IDN provides me with learning opportunities and helps me grow',
  // Accountability & Performance (25–29)
  'I have a clear understanding of what my responsibilities (including OKR) are',
  'I know how to achieve my OKR',
  'I feel that my direct supervisor trusts me to make decisions related to my work',
  'I believe that I am taking full responsibility and ownership of my work',
  'I believe that IDN keeps me accountable and responsible for my work',
  // Recognition (30–33)
  'In general, I feel that IDN appreciates my work and contributions',
  'I feel that my leaders (direct supervisor) recognizes my work and contribution',
  'I feel recognized and appreciated by other Timmy for my contributions',
  'I feel that IDN supports and takes care of my wellbeing',
  // Workplace Support (34–36)
  'I feel that the facilities and resources at the workplace effectively support my work',
  'The workplace environment and available facilities contribute positively to my overall well-being',
  'I feel that the IDN office is comfortable',
  // Integrity (37–39)
  'I believe that I have displayed a high level of integrity during my time in IDN',
  'I believe that my team leader has displayed a high level of integrity',
  'I believe that my team has displayed a high level of integrity',
  // Timmy Experience (40–42)
  'Overall, I am happy working at IDN',
  'Overall, I am grateful working at IDN',
  'Overall, I am proud working at IDN',
  // NPS item index 43
  'How likely are you to recommend IDN as a place to work?',
];

// Participation rate data from report (static, used as "previous quarter" reference)
const PARTICIPATION_DATA = {
  byDept: [
    { dept:'Audience Development', q4:'100%', q1:'97%', dir:-1 },
    { dept:'Boss Creator',          q4:'48%',  q1:'92%', dir:1 },
    { dept:'Business Development',  q4:'95%',  q1:'93%', dir:-1 },
    { dept:'Business Operations',   q4:'100%', q1:'80%', dir:-1 },
    { dept:'Communications',        q4:'100%', q1:'100%',dir:0 },
    { dept:'Corporate Strategy',    q4:'100%', q1:'100%',dir:0 },
    { dept:'Engineering',           q4:'81%',  q1:'98%', dir:1 },
    { dept:'Finance & Accounting',  q4:'100%', q1:'84%', dir:-1 },
    { dept:'Fortune',               q4:'100%', q1:'100%',dir:0 },
    { dept:'GGWP',                  q4:'100%', q1:'93%', dir:-1 },
    { dept:'ICE',                   q4:'94%',  q1:'99%', dir:1 },
    { dept:'IDN App',               q4:'100%', q1:'100%',dir:0 },
    { dept:'IDN Creative',          q4:'100%', q1:'100%',dir:0 },
    { dept:'IDN Event',             q4:'96%',  q1:'100%',dir:1 },
    { dept:'IDN Kids',              q4:'100%', q1:'100%',dir:0 },
    { dept:'IDN Times',             q4:'88%',  q1:'91%', dir:1 },
    { dept:'Video',                 q4:'82%',  q1:'100%',dir:1 },
    { dept:'JKT48',                 q4:'96%',  q1:'69%', dir:-1 },
    { dept:'People Operations',     q4:'100%', q1:'100%',dir:0 },
    { dept:'Lifestyle Media',       q4:'100%', q1:'88%', dir:-1 },
    { dept:'Product',               q4:'85%',  q1:'93%', dir:1 },
  ],
  byTenure: [
    { tenure:'< 6 months',     q4:'100%', q1:'93%', dir:-1 },
    { tenure:'6 months – 1 yr',q4:'87%',  q1:'91%', dir:1 },
    { tenure:'1 – 2 years',    q4:'100%', q1:'92%', dir:-1 },
    { tenure:'2 – 3 years',    q4:'83%',  q1:'93%', dir:1 },
    { tenure:'3 – 4 years',    q4:'91%',  q1:'90%', dir:-1 },
    { tenure:'4 – 5 years',    q4:'96%',  q1:'97%', dir:1 },
    { tenure:'> 5 years',      q4:'89%',  q1:'94%', dir:1 },
  ],
};

// Previous quarter scores (from report)
const PREV_SCORES = {
  avg: { vv:77, ld:74, tw:75, cm:76, cu:75, pd:76, ap:79, rc:71, ws:71, in:78, tx:75, total:75 },
  fav567: { vv:80, ld:72, tw:76, cm:78, cu:75, pd:77, ap:83, rc:66, ws:66, in:83, tx:73, total:75 },
  fav67:  { vv:48, ld:43, tw:45, cm:48, cu:43, pd:47, ap:54, rc:37, ws:36, in:54, tx:46, total:46 },
};

// NPS by dept from report
const NPS_BY_DEPT_Q4 = {
  'Audience Development':27,'Business Development':22,'Business Operations':20,
  'Boss Creator':27,'Communications':27,'Corporate Strategy':50,'Engineering':20,
  'Finance & Accounting':33,'Fortune':38,'GGWP':26,'ICE':27,'IDN Creative':35,
  'IDN Event':54,'IDN App':14,'IDN Kids':50,'IDN Times':45,'Video':9,
  'JKT48':58,'Lifestyle Media':58,'People Operations':50,'Product':9,
};

// ─── UTILITY ─────────────────────────────────────────────────────────
function csvUrl(sheetId, gid) {
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
}

function extractSheetId(url) {
  const m = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

async function fetchCSV(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const text = await res.text();
  return new Promise((resolve, reject) => {
    Papa.parse(text, {
      header: false, skipEmptyLines: true,
      complete: r => resolve(r.data),
      error: e => reject(e),
    });
  });
}

// ─── PARSE RAW RESPONSE ROWS ─────────────────────────────────────────
function parseTenure(raw) {
  if (!raw) return 'Unknown';
  const r = raw.trim().toLowerCase();
  if (r.includes('less than 6') || r.includes('< 6')) return '< 6 months';
  if (r.includes('6 month') || r.includes('6m') || r === '6months-1year' || r.includes('6 months - 1') || r.includes('6months') ) return '6 months – 1 yr';
  if (r.includes('1 - 2') || r.includes('1-2')) return '1 – 2 years';
  if (r.includes('2 - 3') || r.includes('2-3')) return '2 – 3 years';
  if (r.includes('3-4') || r.includes('3 - 4') || r.includes('3-4 years')) return '3 – 4 years';
  if (r.includes('4-5') || r.includes('4 - 5')) return '4 – 5 years';
  if (r.includes('5 year') || r.includes('> 5') || r.includes('>5') || r === '5 years' || r === '5years') return '> 5 years';
  return raw.trim();
}

function normalizeTeam(raw) {
  if (!raw) return 'Other';
  const r = raw.trim();
  // Map common variations
  const map = {
    'Audience Development':'Audience Development',
    'Boss Creator':'Boss Creator','BOSS':'Boss Creator',
    'Business Development':'Business Development','BD':'Business Development',
    'Business Operations':'Business Operations','Bops':'Business Operations',
    'Communications':'Communications','Comms':'Communications',
    'Corporate Strategy':'Corporate Strategy','CorpStr':'Corporate Strategy',
    'Engineering':'Engineering','Eng':'Engineering',
    'Finance & Accounting':'Finance & Accounting','Finance':'Finance & Accounting',
    'Fortune':'Fortune',
    'GGWP':'GGWP','GGWP.ID':'GGWP',
    'ICE':'ICE',
    'IDN App':'IDN App',
    'IDN Creative':'IDN Creative',
    'IDN Event':'IDN Event',
    'IDN Kids':'IDN Kids',
    'IDN Times':'IDN Times',
    'Video':'Video','IDN Video':'Video',
    'JKT48':'JKT48',
    'People Operations':'People Operations','Pops':'People Operations','POPS':'People Operations',
    'Lifestyle Media':'Lifestyle Media',
    'Product':'Product',
  };
  return map[r] || r;
}

function parseRow(row) {
  // row indices (0-based):
  // 0: Timestamp, 1: Email, 2: (blank), 3: Office, 4: Team, 5: Tenure
  // 6..49 = Q1..Q44
  // 50 = Q45 (did well), 51 = Q46 (improve)
  const qs = [];
  for (let i = 6; i <= 49; i++) {
    qs.push(parseInt(row[i]) || null);
  }
  return {
    timestamp: row[0],
    dept: normalizeTeam(row[4]),
    tenure: parseTenure(row[5]),
    qs,          // array of 44 values (index 0=Q1 … 43=Q44)
    q45: row[50] || '',
    q46: row[51] || '',
  };
}

// ─── CALCULATE SCORES ────────────────────────────────────────────────
function calcAreaScores(respondents, method) {
  const result = {};
  AREAS.forEach(area => {
    const vals = [];
    respondents.forEach(r => {
      const scores = area.items.map(i => r.qs[i]).filter(v => v !== null && !isNaN(v));
      if (scores.length === 0) return;
      if (method === 'avg') {
        vals.push(scores.reduce((a,b)=>a+b,0) / scores.length);
      } else if (method === 'fav567') {
        vals.push(scores.filter(v=>v>=5).length / scores.length * 100);
      } else {
        vals.push(scores.filter(v=>v>=6).length / scores.length * 100);
      }
    });
    if (method === 'avg') {
      result[area.key] = vals.length ? (vals.reduce((a,b)=>a+b,0)/vals.length)/7*100 : 0;
    } else {
      result[area.key] = vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : 0;
    }
  });
  // total
  const areaVals = AREAS.map(a=>result[a.key]).filter(v=>!isNaN(v));
  result.total = areaVals.length ? areaVals.reduce((a,b)=>a+b,0)/areaVals.length : 0;
  return result;
}

function calcItemScores(respondents, method) {
  return QUESTION_LABELS.slice(0,43).map((_,qi) => {
    const vals = respondents.map(r=>r.qs[qi]).filter(v=>v!==null&&!isNaN(v));
    if (!vals.length) return 0;
    if (method === 'avg') return (vals.reduce((a,b)=>a+b,0)/vals.length)/7*100;
    if (method === 'fav567') return vals.filter(v=>v>=5).length/vals.length*100;
    return vals.filter(v=>v>=6).length/vals.length*100;
  });
}

function calcNPS(respondents) {
  const npsVals = respondents.map(r=>r.qs[43]).filter(v=>v!==null&&!isNaN(v));
  const promoters  = npsVals.filter(v=>v>=6).length;
  const detractors = npsVals.filter(v=>v<=2).length;
  const total = npsVals.length;
  if (!total) return { nps:0, promoters:0, passives:0, detractors:0 };
  const pPct = promoters/total*100;
  const dPct = detractors/total*100;
  return {
    nps: Math.round(pPct - dPct),
    promoters: Math.round(pPct),
    passives: Math.round((total-promoters-detractors)/total*100),
    detractors: Math.round(dPct),
    total,
  };
}

function calcHeatmapDept(respondents, method) {
  const depts = [...new Set(respondents.map(r=>r.dept))].sort();
  const rows = AREAS.map(area => {
    const cols = {};
    depts.forEach(dept => {
      const sub = respondents.filter(r=>r.dept===dept);
      const sc = calcAreaScores(sub, method);
      cols[dept] = Math.round(sc[area.key]);
    });
    const allSc = calcAreaScores(respondents, method);
    cols['_all'] = Math.round(allSc[area.key]);
    return { area: area.label, cols };
  });
  // totals row
  const totalCols = {};
  depts.forEach(dept => {
    const sub = respondents.filter(r=>r.dept===dept);
    const sc = calcAreaScores(sub, method);
    totalCols[dept] = Math.round(sc.total);
  });
  totalCols['_all'] = Math.round(calcAreaScores(respondents, method).total);
  return { depts, rows, totalCols };
}

function calcHeatmapTenure(respondents, method) {
  const tenures = ['< 6 months','6 months – 1 yr','1 – 2 years','2 – 3 years','3 – 4 years','4 – 5 years','> 5 years'];
  const rows = AREAS.map(area => {
    const cols = {};
    tenures.forEach(t => {
      const sub = respondents.filter(r=>r.tenure===t);
      if (!sub.length) { cols[t] = null; return; }
      const sc = calcAreaScores(sub, method);
      cols[t] = Math.round(sc[area.key]);
    });
    const allSc = calcAreaScores(respondents, method);
    cols['_all'] = Math.round(allSc[area.key]);
    return { area: area.label, cols };
  });
  const totalCols = {};
  tenures.forEach(t => {
    const sub = respondents.filter(r=>r.tenure===t);
    if (!sub.length) { totalCols[t] = null; return; }
    totalCols[t] = Math.round(calcAreaScores(sub, method).total);
  });
  totalCols['_all'] = Math.round(calcAreaScores(respondents, method).total);
  return { tenures, rows, totalCols };
}

// ─── MAIN LOADER ─────────────────────────────────────────────────────
window.THI = {
  quarters: [],   // [{label, sheetId, respondents, loaded}]
  activeQuarter: 0,
  activeMethod: 'avg',
  AREAS, QUESTION_LABELS, PREV_SCORES, PARTICIPATION_DATA, NPS_BY_DEPT_Q4,
  calcAreaScores, calcItemScores, calcNPS, calcHeatmapDept, calcHeatmapTenure,
};

async function loadRegistry() {
  const url = csvUrl(REGISTRY_SHEET_ID, REGISTRY_GID);
  try {
    const rows = await fetchCSV(url);
    // skip header row
    const quarters = rows.slice(1)
      .filter(r => r[0] && r[0].trim())
      .map(r => ({
        label: r[0].trim(),
        url: (r[1] || '').trim(),
        sheetId: extractSheetId((r[1]||'').trim()),
        respondents: null,
        loaded: false,
      }));
    return quarters;
  } catch(e) {
    console.warn('Registry fetch failed, using embedded fallback', e);
    return [{
      label: 'Quarter 1',
      url: 'https://docs.google.com/spreadsheets/d/156ZNZbkyEEU6aq2t-d1dMkJ2vgJBFnKf/edit',
      sheetId: '156ZNZbkyEEU6aq2t-d1dMkJ2vgJBFnKf',
      respondents: null, loaded: false,
    }];
  }
}

async function loadQuarterData(quarter) {
  if (quarter.loaded) return;
  if (!quarter.sheetId) { quarter.loaded = true; quarter.respondents = []; return; }
  // Try the specific gid first, then fallback to gid 0
  const gidsToTry = ['1236315379', '0'];
  for (const gid of gidsToTry) {
    try {
      const url = csvUrl(quarter.sheetId, gid);
      const rows = await fetchCSV(url);
      // Find header row
      let startIdx = 0;
      for (let i = 0; i < Math.min(5, rows.length); i++) {
        if (rows[i][0] && rows[i][0].toLowerCase().includes('timestamp')) {
          startIdx = i + 1; break;
        }
      }
      const respondents = rows.slice(startIdx)
        .filter(r => r[4] && r[6]) // must have team & at least first answer
        .map(parseRow)
        .filter(r => r.qs.some(v => v !== null));
      quarter.respondents = respondents;
      quarter.loaded = true;
      console.log(`Loaded ${respondents.length} respondents for ${quarter.label}`);
      return;
    } catch(e) {
      console.warn(`Failed gid ${gid}:`, e);
    }
  }
  // If all fail, use empty
  quarter.respondents = [];
  quarter.loaded = true;
}

window.initDataLoader = async function() {
  const quarters = await loadRegistry();
  // Only show quarters that have a URL
  THI.quarters = quarters;
  // Load first quarter with data
  const first = quarters.find(q => q.sheetId) || quarters[0];
  if (first) await loadQuarterData(first);
  THI.activeQuarter = quarters.indexOf(first);
  return THI;
};
