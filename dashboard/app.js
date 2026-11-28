// Sector Showdown dashboard: renders window.RADAR (written by main.ts beside this page's folder).
(function () {
  const R = window.RADAR;
  const $ = (s) => document.querySelector(s);
  const money = (n) => n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'M' : '$' + Math.round(n / 1e3) + 'K';
  const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const sectorBadge = (s) => `<span class="badge" style="background:hsl(${hue(s)},55%,38%)">${s}</span>`;
  const pct = (v) => v === null ? '—' : `<span class="${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '+' : ''}${v.toFixed(1)}%</span>`;
  const age = (d) => d === null ? '—' : d >= 365 ? (d / 365).toFixed(1) + 'y' : d + 'd';

  // Integrity / reproducibility strip: the gate's facts and the model's held-out test scores.
  const v = R.validation;
  $('#integrity').innerHTML =
    `<div><b>${R.board_size} rows</b> · watchlist ${R.watchlist_size}/${R.watchlist_size} covered · ${R.sectors.length} sectors, each with a marked winner</div>` +
    `<div>Model <b>${R.model_version}</b>: log-log TVL→market-cap fit on ${v.peers} token peers. Sector fit kept only where it passed BOTH held-out tests: <b>${v.kept_sectors.length ? v.kept_sectors.join(', ') : 'none'}</b>. Growth term: <b>${v.growth_kept ? 'kept' : 'dropped — failed a held-out test'}</b>.</div>` +
    `<div>Held-out median log error — walk-forward: global ${v.walk_forward.global}, sector ${v.walk_forward.sector}; leave-one-out: global ${v.leave_one_out.global}, sector ${v.leave_one_out.sector}. Snapshot: DefiLlama, ${R.as_of}.</div>`;

  // Hero: Showdown of the Day — the sector with the largest total implied value, top 3 versus.
  const show = R.rows.filter((r) => r.sector === R.showdown_sector).slice(0, 3);
  $('#hero-sub').textContent = `Sector: ${R.showdown_sector} — the three highest implied values in the sector, head to head. The winner carries the sector badge everywhere on this board.`;
  $('#hero').innerHTML = show.map((r) => `
    <article class="vcard ${r.sector_winner ? 'win' : ''}">
      ${sectorBadge(r.sector)} ${r.sector_winner ? '<span class="badge gold">Terbaik di Sektor</span>' : ''}
      <h3>#${r.rank} ${r.name}</h3>
      <div class="big">${money(r.implied_value_usd)} implied</div>
      <table>
        <tr><td>TVL</td><td>${money(r.tvl_usd)}</td></tr>
        <tr><td>7d change</td><td>${r.change_7d === null ? '—' : r.change_7d.toFixed(1) + '%'}</td></tr>
        <tr><td>Launch odds (sector base rate)</td><td>${Math.round(r.launch_odds * 100)}%</td></tr>
        <tr><td>Chains</td><td>${r.chains.slice(0, 3).join(', ') || '—'}</td></tr>
        <tr><td>Fit used</td><td>${r.fit} fit</td></tr>
      </table>
      <p><button class="pill" data-open="${r.slug}">Farm plan &amp; detail →</button></p>
    </article>`).join('');

  // Sector winners.
  $('#winners').innerHTML = R.sectors.map((s) => {
    const w = R.rows.find((r) => r.slug === s.winner_slug);
    return `<div class="wcard" data-open="${s.winner_slug}">${sectorBadge(s.sector)}
      <div class="wn">${s.winner_name}</div>
      <div class="wv">${money(w.implied_value_usd)} implied · ${s.rows} contenders · sector TVL ${money(s.total_tvl_usd)}</div></div>`;
  }).join('');

  // Filters + board.
  let sector = 'ALL';
  const pills = ['ALL', ...R.sectors.map((s) => s.sector)];
  $('#filters').innerHTML = pills.map((s) => {
    const n = s === 'ALL' ? R.board_size : R.sectors.find((x) => x.sector === s).rows;
    return `<button class="pill" data-sector="${s}" aria-pressed="${s === 'ALL'}">${s !== 'ALL' ? `<span class="dot" style="background:hsl(${hue(s)},60%,45%)"></span>` : ''}${s === 'ALL' ? 'All sectors' : s} (${n})</button>`;
  }).join('');

  function render() {
    const q = $('#q').value.trim().toLowerCase();
    const sort = $('#sort').value;
    let rows = R.rows.filter((r) => (sector === 'ALL' || r.sector === sector) &&
      (q === '' || r.name.toLowerCase().includes(q) || r.slug.includes(q) || r.chains.join(' ').toLowerCase().includes(q)));
    const key = { rank: (r) => -r.implied_value_usd, tvl: (r) => -r.tvl_usd, odds: (r) => -r.launch_odds, change: (r) => -(r.change_7d ?? -999), age: (r) => -(r.age_days ?? -1) }[sort];
    rows = [...rows].sort((a, b) => key(a) - key(b));
    $('#count').textContent = `Showing ${rows.length} of ${R.board_size} protocols${sector === 'ALL' ? '' : ' in ' + sector}. Click any row for its farm plan, model breakdown and sector versus.`;
    document.querySelector('#board tbody').innerHTML = rows.map((r) => `
      <tr data-open="${r.slug}" class="${r.sector_winner ? 'winrow' : ''}">
        <td class="num">${r.rank}</td>
        <td><b>${r.name}</b>${r.sector_winner ? ' <span class="badge gold">Terbaik di Sektor</span>' : ''}</td>
        <td>${sectorBadge(r.sector)}</td>
        <td class="num">${money(r.tvl_usd)}</td>
        <td class="num">${pct(r.change_7d)}</td>
        <td class="num"><b>${money(r.implied_value_usd)}</b></td>
        <td class="num">${Math.round(r.launch_odds * 100)}%</td>
        <td class="num">${age(r.age_days)}</td>
        <td>${r.fit}</td>
      </tr>`).join('');
    bindOpen();
  }

  function openDetail(slug) {
    const r = R.rows.find((x) => x.slug === slug);
    if (!r) return;
    const versus = R.rows.filter((x) => x.sector === r.sector).slice(0, 3);
    const max = Math.max(...versus.map((x) => x.implied_value_usd));
    $('#d-name').innerHTML = `${r.name} ${sectorBadge(r.sector)} ${r.sector_winner ? '<span class="badge gold">Terbaik di Sektor</span>' : ''}`;
    $('#d-body').innerHTML = `<div class="dgrid">
      <div><h3>Model breakdown</h3><table>
        <tr><td>Board rank</td><td>#${r.rank} of ${R.board_size}</td></tr>
        <tr><td>Sector rank</td><td>#${r.sector_rank} in ${r.sector}</td></tr>
        <tr><td>TVL</td><td>${money(r.tvl_usd)}</td></tr>
        <tr><td>Implied value</td><td>${money(r.implied_value_usd)}</td></tr>
        <tr><td>Fit used</td><td>${r.fit} fit</td></tr>
        <tr><td>Launch odds</td><td>${Math.round(r.launch_odds * 100)}% (sector tokenisation base rate)</td></tr>
        <tr><td>7d change</td><td>${r.change_7d === null ? 'unreported' : r.change_7d.toFixed(1) + '%'}</td></tr>
        <tr><td>Age on DefiLlama</td><td>${r.age_days === null ? 'unknown' : r.age_days + ' days'}</td></tr>
        <tr><td>Chains</td><td>${r.chains.join(', ') || '—'}</td></tr></table>
        <h3>Versus — top of ${r.sector}</h3>
        ${versus.map((x) => `<div>${x.sector_winner ? '★ ' : ''}${x.name} — ${money(x.implied_value_usd)}<div class="bar"><i style="width:${Math.max(4, Math.round(x.implied_value_usd / max * 100))}%"></i></div></div>`).join('')}
      </div>
      <div><h3>Farm plan — ${r.farm_steps.length} steps</h3>
        <ol class="steps">${r.farm_steps.map((s) => `<li>${s}</li>`).join('')}</ol></div>
    </div>`;
    const d = $('#detail');
    d.hidden = false;
    d.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function bindOpen() {
    document.querySelectorAll('[data-open]').forEach((el) =>
      el.addEventListener('click', () => openDetail(el.getAttribute('data-open'))));
  }
  document.querySelectorAll('#filters .pill').forEach((b) => b.addEventListener('click', () => {
    sector = b.getAttribute('data-sector');
    document.querySelectorAll('#filters .pill').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  }));
  $('#q').addEventListener('input', render);
  $('#sort').addEventListener('change', render);

  $('#live').innerHTML = R.live.map((p) => `<span>${p.name} — mcap ${money(p.mcap_usd)}</span>`).join('');
  $('#model-note').textContent = `How to read this board: implied value comes from a log-log fit of market cap on TVL over the snapshot's own token peers, applied per sector only where that sector's fit beat the global fit on both a walk-forward and a leave-one-out test; every other sector uses the global fit. Launch odds are the sector's tokenisation base rate in the snapshot, smoothed toward the global rate. Farm plans are generated from each protocol's own category, chain, TVL and age.`;
  render();
  bindOpen();
})();
