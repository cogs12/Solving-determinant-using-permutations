const MAX_N = 7;  // solves automatically up to here; above it, Solve starts the calculation
let N = 3, A = [], tmr, seq = 0, ctrl = null, RUN = '', R = null, PG = 1;
const needsSolve = () => N > MAX_N;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fix = s => String(s).replaceAll('-', '−');
const commas = s => String(s).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const fact = n => { let f = 1n; for (let i = 2n; i <= BigInt(n); i++) f *= i; return commas(f); };

const PRESETS = {
  sample: [[2, 1, 3], [1, 3, 1], [1, 2, 4]],
  two: [[2, 1], [5, 3]],
  sing: [[1, 2], [2, 4]]
};

function load(m) { N = m.length; A = m.map(r => r.map(String)); build(); }

function setSize(n) {
  A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (A[i] && A[i][j] !== undefined) ? A[i][j] : '0'));
  N = n;
  build();
}

function build() {
  $('size').value = N;
  $('solveBar').hidden = !needsSolve();
  document.querySelectorAll('#chips button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.n === N)));
  $('form').innerHTML = `<table class="cg"><tbody>${A.map((row, i) => '<tr>' + row.map((v, j) =>
    `<td><input inputmode="decimal" aria-label="Row ${i + 1}, column ${j + 1}" data-r="${i}" data-c="${j}" value="${esc(v)}"></td>`).join('') + '</tr>').join('')}</tbody></table>`;
  compute();
}

const mat = (M, hl = -1) => `<div class="box"><table class="m" role="presentation">${M.map((r, i) => `<tr${i === hl ? ' class="hl"' : ''}>` + r.map(v => `<td>${esc(fix(v))}</td>`).join('') + '</tr>').join('')}</table></div>`;

const FORMULA = `<p class="fm">det(A) =
  <span class="op"><span>Σ</span><small>σ∈S<sub>n</sub></small></span>
  sgn(σ)
  <span class="op"><small>n</small><span>Π</span><small>i=1</small></span>
  a<sub>i,σ(i)</sub></p>`;

const matCard = `<section class="card span"><h2><span class="n">1</span>Matrix A</h2>`;

const th = ['#', 'σ', 'Inversions (pairs out of order)', 'Count', 'sgn(σ)', 'Entries a<sub>i,σ(i)</sub> and their values', 'Product', 'SP (sgn × product)', 'Running sum = previous + SP'];
const PER = 10;  // permutations shown per page in card 2
const table = (rows, n, page) => {
  const off = page ? (page - 1) * PER : 0;
  const vis = page ? rows.slice(off, off + PER) : rows;
  const d = String(n).length;
  // fixed column widths in "ch" (monospace characters): #, σ, inversions, count, sgn, entries, product, term, running sum
  const w = [Math.max(5, String(rows.length).length + 2), 3 + n * d + 2 * (n - 1), 36, 7, 7, 36, 14, 14, 30];
  const cw = w.map(x => `calc(${x}ch + 24px)`);
  const total = `calc(${w.reduce((a, b) => a + b, 0)}ch + ${w.length * 24}px)`;
  const run = i => `${fix(i ? rows[i - 1][8] : '0')} + (${fix(rows[i][7])})<br>= ${fix(rows[i][8])}`;
  const entries = s => { const [a, b] = String(s).split(' = '); return `${fix(a)}<br>= ${fix(b || '')}`; };
  return `<div class="box"><table class="vt" style="width:${total}"><colgroup>${cw.map(x => `<col style="width:${x}">`).join('')}</colgroup>
  <tr>${th.map(h => `<th>${h}</th>`).join('')}</tr>${vis.map((t, k) =>
    `<tr><td>${t[0]}</td><td class="sg">${t[1]}</td><td class="wk">${t[2]}</td><td>${t[3]}</td><td>${fix(t[4])}</td><td class="wk">${entries(t[5])}</td><td>${fix(t[6])}</td><td>${fix(t[7])}</td><td class="rs">${run(off + k)}</td></tr>`).join('')}</table></div>`;
};
const pageCount = r => Math.max(1, Math.ceil(r.terms.length / PER));
const pagerHtml = r => {
  const pages = pageCount(r), atFirst = PG <= 1, atLast = PG >= pages;
  return `<button class="btn" data-pg="first"${atFirst ? ' disabled' : ''}>« First</button>
   <button class="btn" data-pg="prev"${atFirst ? ' disabled' : ''}>‹ Back</button>
   <span class="pinfo">Page <input type="number" class="pgin" id="pgin" min="1" max="${pages}" value="${PG}" style="width:calc(${String(pages).length}ch + 46px)" aria-label="Page number"> of ${commas(pages)}</span>
   <button class="btn" data-pg="next"${atLast ? ' disabled' : ''}>Next ›</button>
   <button class="btn" data-pg="last"${atLast ? ' disabled' : ''}>Last »</button>`;
};
const VH = '<h2><span class="n">4</span>Verification</h2>';
const verifyIdle = () => `<section class="card span vbox" id="verCard" data-state="idle" role="button" tabindex="0">${VH}</section>`;

const stepCard = s => `<div class="st"><p class="lab"><span class="sn">${s.col}</span>Column ${s.col}${s.pivot ? ` · pivot ${esc(fix(s.pivot))}` : ''}</p>
  <ul class="wl">${s.ops.map(o => `<li>${esc(fix(o))}</li>`).join('')}</ul>${mat(s.matrix, s.pivot_row)}</div>`;

function verifyBody(r, g) {
  const counted = BigInt(r.count) === BigInt(r.factorial);
  const balanced = r.n < 2 || BigInt(r.even) * 2n === BigInt(r.count);
  const same = g.det === r.det;
  const items = [
    [counted, `${commas(r.count)} permutations were added, which equals n! = ${commas(r.factorial)}`],
    ...(r.n >= 2 ? [[balanced, `Even and odd permutations are equal in number (${commas(r.even)} even, ${commas(BigInt(r.count) - BigInt(r.even))} odd)`]] : []),
    [same, `det(A) by Gaussian elimination equals det(A) from the permutation sum (${fix(g.det)} and ${fix(r.det)})`]
  ];
  const ok = items.every(q => q[0]);
  const sw = r.n <= 3 ? 300 : r.n <= 5 ? 420 : r.n <= 8 ? 640 : 900;
  const end = g.zero_col
    ? `<p class="eqt">Column ${g.zero_col} has no nonzero pivot, so the rows are dependent and det(A) = 0.</p>`
    : `<p class="lab">Upper triangular matrix U</p>${mat(g.final)}
       <p class="eqt">det(A) = (−1)<sup>${g.swaps}</sup> × ${g.diag.map(d => `(${esc(fix(d))})`).join(' × ')}</p>`;
  return `${VH}
   <p class="mut">The determinant is computed a second way. Gaussian elimination row-reduces A to an upper triangular matrix: a row swap flips the sign, adding a multiple of one row to another changes nothing, and det(A) is the sign times the product of the diagonal.</p>
   <div class="steps" style="--sw:${sw}px"><div class="st"><p class="lab">Start: matrix A</p>${mat(r.A)}</div>${g.steps.map(stepCard).join('')}</div>
   ${end}
   <div class="ans"><div>det(A) = ${fix(g.det)}</div></div>
   <ul class="chk" style="margin-top:12px">${items.map(q => `<li class="${q[0] ? 'ok' : 'bad'}">${q[0] ? '✔' : '✘'} ${q[1]}</li>`).join('')}</ul>
   <p class="big ${ok ? 'ok' : 'bad'}">${ok ? '✔ The determinant is verified.' : '✘ Verification failed. Recheck your entries.'}</p>`;
}

const report = r => `${matCard}${mat(A)}</section>
  <section class="card span"><h2><span class="n">2</span>All ${commas(r.count)} permutations</h2>
   <div class="pager" id="pager" role="navigation" aria-label="Permutation pages">${pagerHtml(r)}</div>
   <p class="mut">Each row picks one entry from every row of A, with row i using column σ(i). Inversions are the pairs of columns that are out of order: an even count gives sgn = +1 and an odd count gives −1. SP is the sign times the product. The last column adds each SP to the previous running sum.</p>
   <div id="permTbl">${table(r.terms, r.n, PG)}</div></section>
  <section class="card span"><h2><span class="n">3</span>Sum</h2>${FORMULA}
   <div class="ans"><div>det(A) = ${fix(r.det)}</div></div></section>
  ${verifyIdle()}`;

const newRun = () => Date.now() + '-' + Math.random().toString(36).slice(2);

function cancelRun() {
  if (!ctrl) return;
  fetch('/api/stop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ run: RUN }) }).catch(() => {});
  ctrl.abort();
  ctrl = null;
  $('solveBtn').disabled = false;
  $('stopBtn').hidden = true;
}

async function compute(force) {
  cancelRun();
  if (needsSolve()) {
    if (!force) {
      seq++;
      $('err').textContent = '';
      $('out').innerHTML = '';
      $('solveHint').textContent = `${N}×${N} has ${fact(N)} permutations. it can use several GB of memory, freeze the page, and take long to show. Solve to start, and Stop to cancel.`;
      return;
    }
    $('out').innerHTML = '<p class="mut">Solving…</p>';
    $('solveBtn').disabled = true;
    $('stopBtn').hidden = false;
    $('solveHint').textContent = '';
    RUN = newRun();
    ctrl = new AbortController();
  }
  const mine = ++seq;
  try {
    const r = await fetch('/api/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ A, run: needsSolve() ? RUN : '' }),
      signal: ctrl ? ctrl.signal : undefined
    });
    if (mine !== seq) return;
    if (r.status === 422) {
      const j = await r.json().catch(() => ({}));
      $('err').textContent = typeof j.detail === 'string' ? j.detail : 'The API could not read this matrix.';
      $('out').innerHTML = '';
      return;
    }
    if (!r.ok) throw new Error('API returned ' + r.status);
    const j = await r.json();
    if (mine !== seq || j.stopped) return;
    $('err').textContent = '';
    R = j;
    R.A = A.map(row => row.slice());
    PG = 1;
    $('out').innerHTML = report(j);
  } catch (e) {
    if (e.name === 'AbortError') return;
    $('err').textContent = 'Could not reach the Python API. Run det_api.py first.';
    $('out').innerHTML = '';
  } finally {
    if (mine === seq) {
      ctrl = null;
      $('solveBtn').disabled = false;
      $('stopBtn').hidden = true;
    }
  }
}

$('chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setSize(+b.dataset.n); });
$('size').addEventListener('change', () => {
  const v = parseInt($('size').value, 10);
  setSize(v >= 1 ? v : N);
});
$('presets').addEventListener('click', e => {
  const p = e.target.dataset.p;
  if (!p) return;
  if (p === 'clear') { A = A.map(r => r.map(() => '0')); build(); }
  else if (p === 'rand') { A = A.map(r => r.map(() => String(Math.floor(Math.random() * 19) - 9))); build(); }
  else load(PRESETS[p]);
});
$('form').addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.r === undefined) return;
  A[+el.dataset.r][+el.dataset.c] = el.value;
  clearTimeout(tmr);
  tmr = setTimeout(compute, 150);
});
const showPage = p => {
  const pages = pageCount(R);
  PG = Math.min(pages, Math.max(1, p));
  $('permTbl').innerHTML = table(R.terms, R.n, PG);
  $('pgin').value = PG;
  document.querySelectorAll('#pager [data-pg]').forEach(b => { b.disabled = ['first', 'prev'].includes(b.dataset.pg) ? PG <= 1 : PG >= pages; });
  if (document.activeElement && document.activeElement.disabled) $('pgin').focus();
};
$('out').addEventListener('click', e => {
  const b = e.target.closest('button[data-pg]');
  if (!b || !R) return;
  const g = b.dataset.pg;
  showPage(g === 'first' ? 1 : g === 'prev' ? PG - 1 : g === 'next' ? PG + 1 : pageCount(R));
});
$('out').addEventListener('change', e => {
  if (e.target.id !== 'pgin' || !R) return;
  const v = parseInt(e.target.value, 10);
  showPage(isNaN(v) ? PG : v);
});
const runVerify = async () => {
  const card = $('verCard');
  if (!card || !R || card.dataset.state !== 'idle') return;  // only one press: busy and done cards ignore it
  const mine = R;
  card.dataset.state = 'busy';
  card.removeAttribute('role');
  card.removeAttribute('tabindex');
  card.innerHTML = `${VH}<p class="mut">Verifying…</p>`;
  try {
    const resp = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ A: mine.A }) });
    if (!resp.ok) throw new Error('API returned ' + resp.status);
    const g = await resp.json();
    if (R !== mine) return;
    card.dataset.state = 'done';
    card.innerHTML = verifyBody(mine, g);
  } catch (e) {
    if (R !== mine) return;
    card.dataset.state = 'idle';  // the press did not complete, so it can be tried again
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.innerHTML = `${VH}<p class="msg">Could not run the verification. Press to try again.</p>`;
  }
};
$('out').addEventListener('click', e => { if (e.target.closest('#verCard')) runVerify(); });
$('out').addEventListener('keydown', e => {
  if (e.target.id === 'verCard' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); runVerify(); }
});
$('solveBtn').addEventListener('click', () => compute(true));
$('stopBtn').addEventListener('click', () => {
  cancelRun();
  compute();
  $('out').innerHTML = '<p class="mut">Stopped.</p>';
});
load(PRESETS.sample);