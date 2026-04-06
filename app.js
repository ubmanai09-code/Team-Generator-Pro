// ─────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────
const COLORS = [
  '#2563eb','#0891b2','#16a34a','#d97706','#dc2626',
  '#7c3aed','#db2777','#0d9488','#ea580c','#65a30d',
  '#1d4ed8','#0e7490','#15803d','#b45309','#b91c1c',
  '#6d28d9','#be185d','#0f766e','#c2410c','#4d7c0f'
];
const TNAMES = [
  'Alpha','Beta','Gamma','Delta','Epsilon','Zeta','Eta','Theta',
  'Iota','Kappa','Lambda','Mu','Nu','Xi','Omicron','Pi',
  'Rho','Sigma','Tau','Upsilon'
];

// ─────────────────────────────────────────────
// State
// ─────────────────────────────────────────────
let S = {
  players: [], nextId: 1,
  savedLists: {},
  mode: 'random',
  numTeams: 2,
  cloudPins: {}
};
let genTeams = null, genSubs = [], genTeamNames = [], draggedSubId = null, draggedFromTeamIdx = -1;
let movePickedPlayer = null; // { id, fromTeamIdx }  fromTeamIdx=-1 means from queue
let teamScores = [];
let scoreGames = []; // array of games; each game = array of scores per team

// ─────────────────────────────────────────────
// Persistence
// ─────────────────────────────────────────────
function loadState() {
  try {
    const d = JSON.parse(localStorage.getItem('tg_v1') || 'null');
    if (!d) return;
    S.players    = Array.isArray(d.players) ? d.players : [];
    S.nextId     = Number.isInteger(d.nextId) ? d.nextId : S.players.length + 1;
    S.savedLists = (d.savedLists && typeof d.savedLists === 'object') ? d.savedLists : {};
    S.mode       = d.mode === 'balanced' ? 'balanced' : 'random';
    S.numTeams   = (Number.isInteger(d.numTeams) && d.numTeams >= 2) ? d.numTeams : 2;
    S.cloudPins  = (d.cloudPins && typeof d.cloudPins === 'object') ? d.cloudPins : {};
    S.players.forEach(p => {
      if (!('skill' in p)) p.skill = 0;
      if (!('active' in p)) p.active = true;
    });
  } catch (_) {}
}

function persist() {
  try {
    localStorage.setItem('tg_v1', JSON.stringify({
      players: S.players, nextId: S.nextId,
      savedLists: S.savedLists, mode: S.mode,
      numTeams: S.numTeams,
      cloudPins: S.cloudPins
    }));
  } catch (_) {}
}

// ─────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────
const esc = s => String(s)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;')
  .replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let _tt;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('on');
  clearTimeout(_tt); _tt = setTimeout(() => el.classList.remove('on'), 2300);
}

// ─────────────────────────────────────────────
// Player actions
// ─────────────────────────────────────────────
function validScore(v) {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

function addPlayer(name, score) {
  name = (name || '').trim();
  if (!name) return false;
  S.players.push({ id: S.nextId++, name, skill: validScore(score), active: true });
  persist(); return true;
}

function setScore(id, val) {
  const p = S.players.find(p => p.id === id);
  if (p) { p.skill = validScore(val); persist(); }
}

function removePlayer(id) {
  const i = S.players.findIndex(p => p.id === id); if (i < 0) return;
  const n = S.players[i].name;
  S.players.splice(i, 1); persist();
  renderPlayers(); updateSummary();
  toast(t('toastRemoved', n));
}

function toggleActive(id) {
  const p = S.players.find(p => p.id === id);
  if (p) { p.active = !p.active; persist(); renderPlayers(); updateSummary(); }
}

// ─────────────────────────────────────────────
// List actions
// ─────────────────────────────────────────────
function saveList(name) {
  if (!name) { toast(t('toastEnterName')); return; }
  if (!S.players.length) { toast(t('toastNoPlayers')); return; }
  if (S.savedLists[name] && !confirm(t('confirmOverwrite', name))) return;
  S.savedLists[name] = JSON.parse(JSON.stringify(S.players));
  persist(); renderLists(); toast(t('toastSaved', name));
  syncToCloud(name);
}

function loadList(name) {
  const list = S.savedLists[name]; if (!list) return;
  if (S.players.length > 0 && !confirm(t('confirmReplace'))) return;
  S.players = JSON.parse(JSON.stringify(list));
  S.nextId = Math.max(0, ...S.players.map(p => p.id)) + 1;
  genTeams = null; genSubs = []; genTeamNames = [];
  persist(); renderAll(); toast(t('toastLoaded', name));
}

function deleteList(name) {
  if (!confirm(t('confirmOverwrite', name))) return;
  delete S.savedLists[name]; persist(); renderLists(); toast(t('toastDeleted'));
}

// ─────────────────────────────────────────────
// Queue assignment
// ─────────────────────────────────────────────
function moveSubToTeam(playerId, teamIdx) {
  const i = genSubs.findIndex(p => p.id === playerId);
  if (i < 0 || !genTeams || !genTeams[teamIdx]) return;
  const [p] = genSubs.splice(i, 1);
  genTeams[teamIdx].push(p);
  movePickedPlayer = null;
  renderTeams();
  toast(`${p.name} → ${genTeamNames[teamIdx] || TNAMES[teamIdx] || teamIdx + 1}`);
}

function handleTeamDrop(e, teamIdx) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  if (draggedSubId !== null) {
    if (draggedFromTeamIdx >= 0) {
      movePlayerBetweenTeams(draggedSubId, draggedFromTeamIdx, teamIdx);
    } else {
      moveSubToTeam(draggedSubId, teamIdx);
    }
    draggedSubId = null; draggedFromTeamIdx = -1;
  }
}

function handleQueueDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  if (draggedSubId !== null && draggedFromTeamIdx >= 0) {
    movePlayerToQueue(draggedSubId, draggedFromTeamIdx);
    draggedSubId = null; draggedFromTeamIdx = -1;
  }
}

function movePlayerToQueue(playerId, fromTeamIdx) {
  if (!genTeams || !genTeams[fromTeamIdx]) return;
  const i = genTeams[fromTeamIdx].findIndex(p => p.id === playerId);
  if (i < 0) return;
  const [p] = genTeams[fromTeamIdx].splice(i, 1);
  genSubs.push(p);
  movePickedPlayer = null;
  renderTeams();
  toast(`${p.name} → ${t('unassignedHdr')}`);
}

function movePlayerBetweenTeams(playerId, fromTeamIdx, toTeamIdx) {
  if (!genTeams || !genTeams[fromTeamIdx] || !genTeams[toTeamIdx]) return;
  if (fromTeamIdx === toTeamIdx) return;
  const i = genTeams[fromTeamIdx].findIndex(p => p.id === playerId);
  if (i < 0) return;
  const [p] = genTeams[fromTeamIdx].splice(i, 1);
  genTeams[toTeamIdx].push(p);
  movePickedPlayer = null;
  renderTeams();
  const nameFrom = genTeamNames[fromTeamIdx] || TNAMES[fromTeamIdx] || fromTeamIdx + 1;
  const nameTo   = genTeamNames[toTeamIdx]   || TNAMES[toTeamIdx]   || toTeamIdx   + 1;
  toast(`${p.name}: ${nameFrom} → ${nameTo}`);
}

function pickPlayerForMove(id, fromTeamIdx) {
  // Toggle off if same player tapped again
  if (movePickedPlayer && movePickedPlayer.id === id) {
    movePickedPlayer = null;
  } else {
    movePickedPlayer = { id, fromTeamIdx };
  }
  renderTeams();
}

// ─────────────────────────────────────────────
// Generation
// ─────────────────────────────────────────────
function generate() {
  const active = S.players.filter(p => p.active);
  const numT = S.numTeams;
  if (active.length < numT) { toast(t('toastNeedPlayers', numT)); return; }
  genSubs = []; genTeamNames = []; movePickedPlayer = null;
  genTeams = S.mode === 'balanced'
    ? distBalanced(active, numT)
    : distRandom(active, numT);
  teamScores = new Array(numT).fill(0);
  scoreGames = [];
  renderTeams();
  document.getElementById('resWrap').classList.remove('hid');
  // Collapse settings panel so results are front and center
  document.getElementById('genPanel').classList.remove('on');
  document.getElementById('genBar').classList.remove('open');
}

function distRandom(pl, n) {
  // Fill each team to exactly floor(total/n); remainder goes to queue.
  const perTeam = Math.floor(pl.length / n);
  const s = shuffle(pl);
  const teams = Array.from({ length: n }, () => []);
  s.forEach((p, i) => {
    if (i < perTeam * n) teams[i % n].push(p);
    else genSubs.push(p);
  });
  return teams;
}

function distBalanced(pl, n) {
  // Greedy LPT with equal team sizes: assign to team with lowest total that
  // still has room (floor(total/n) players). Remainder goes to queue.
  const perTeam = Math.floor(pl.length / n);
  const sorted  = [...pl].sort((a, b) => (b.skill || 0) - (a.skill || 0));
  const teams   = Array.from({ length: n }, () => []);
  const totals  = new Array(n).fill(0);
  sorted.forEach(p => {
    let minIdx = -1;
    for (let i = 0; i < n; i++) {
      if (teams[i].length < perTeam && (minIdx === -1 || totals[i] < totals[minIdx]))
        minIdx = i;
    }
    if (minIdx === -1) genSubs.push(p);
    else { teams[minIdx].push(p); totals[minIdx] += p.skill || 0; }
  });
  return teams;
}

// ─────────────────────────────────────────────
// Export / Import
// ─────────────────────────────────────────────
function dl(content, name, mime) {
  const b = new Blob([content], { type: mime });
  const u = URL.createObjectURL(b);
  const a = document.createElement('a'); a.href = u; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

function expJson() {
  if (!S.players.length) { toast(t('toastNoExport')); return; }
  dl(JSON.stringify({ players: S.players, exportedAt: new Date().toISOString() }, null, 2),
     'players.json', 'application/json');
  toast('Exported players.json');
}

function expCsv() {
  if (!S.players.length) { toast(t('toastNoExport')); return; }
  const rows = ['name,score', ...S.players.map(p => `${csvQ(p.name)},${p.skill}`)];
  dl(rows.join('\r\n'), 'players.csv', 'text/csv');
  toast(t('toastExportedCsv'));
}

function csvQ(v) {
  const s = String(v);
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? `"${s.replace(/"/g, '""')}"` : s;
}

function handleFile(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = e => {
    try {
      const txt = e.target.result;
      if (file.name.toLowerCase().endsWith('.csv')) impCsv(txt);
      else impJson(txt);
    } catch (err) { toast(t('toastLoadFail', err.message)); }
  };
  r.readAsText(file);
}

function parseCsvRow(line) {
  const res = []; let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; } else inQ = !inQ;
    } else if (c === ',' && !inQ) { res.push(cur); cur = ''; }
    else cur += c;
  }
  res.push(cur); return res;
}

function impJson(text) {
  const raw = JSON.parse(text);
  const arr = Array.isArray(raw) ? raw : (Array.isArray(raw.players) ? raw.players : null);
  if (!arr) throw new Error('Expected array or {players:[]}');
  const valid = arr.filter(p => p && typeof p.name === 'string' && p.name.trim());
  if (!valid.length) throw new Error('No valid players');
  mergeReplace(valid.map(p => ({
    name: p.name.trim(),
    score: validScore(p.skill != null ? p.skill : p.score)
  })));
}

function impCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const hdr = lines[0].toLowerCase();
  const data = (hdr.includes('name') || hdr.includes('player')) ? lines.slice(1) : lines;
  const valid = data.map(l => {
    const c = parseCsvRow(l), n = (c[0] || '').trim();
    return n ? { name: n, score: validScore(parseFloat(c[1])) } : null;
  }).filter(Boolean);
  if (!valid.length) throw new Error('No valid rows');
  mergeReplace(valid);
}

function impText(text) {
  const names = text.trim().split(/\r?\n/).map(n => n.trim()).filter(Boolean);
  if (!names.length) throw new Error('No names found');
  mergeReplace(names.map(n => ({ name: n, score: 0 })));
}

function mergeReplace(players) {
  const doRep = S.players.length === 0
    || confirm(t('confirmReplace'));
  if (doRep) { S.players = []; S.nextId = 1; }
  players.forEach(p => S.players.push({ id: S.nextId++, name: p.name, skill: p.score || 0, active: true }));
  genTeams = null; genSubs = []; genTeamNames = [];
  persist(); renderAll(); toast(t('toastImported', players.length));
}

// ─────────────────────────────────────────────
// Copy to clipboard
// ─────────────────────────────────────────────
function copyTeams() {
  if (!genTeams) return;
  let out = '=== TEAMS ===\n\n';
  genTeams.forEach((t, i) => {
    out += `Team ${TNAMES[i] || i + 1} (${t.length} players):\n`;
    t.forEach((p, j) => {
      out += `  ${j + 1}. ${p.name}${p.skill ? ' (' + p.skill + ')' : ''}\n`;
    });
    out += '\n';
  });
  if (genSubs.length) out += 'Unassigned: ' + genSubs.map(p => p.name).join(', ') + '\n';
  navigator.clipboard.writeText(out)
    .then(() => toast(t('toastCopied')))
    .catch(() => toast(t('toastCopyFail')));
}

// ─────────────────────────────────────────────
// Rendering
// ─────────────────────────────────────────────
function renderPlayers() {
  const list = document.getElementById('playerList');
  const n = S.players.length;
  document.getElementById('pCountLbl').textContent =
    n ? n + ' ' + t(n === 1 ? 'teamPlayer' : 'teamPlayers') : t('noPlayers');

  if (!n) {
    list.innerHTML = `<li class="empty"><div class="ei"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity=".35"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
      <p>${t('emptyPlayers')}</p></li>`;
    return;
  }

  list.innerHTML = S.players.map((p, i) => `
    <li class="pitem${p.active ? '' : ' inactive'}">
      <button class="btn-tog" data-action="tog-player" data-id="${p.id}" title="${p.active ? t('titleExclude') : t('titleInclude')}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${p.active ? '<polyline points="20 6 9 17 4 12"/>' : '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'}</svg>
      </button>
      <div class="pidx">${i + 1}</div>
      <div class="pname">${esc(p.name)}</div>
      <input class="pscore" type="number" min="0" value="${p.skill}"
             data-action="set-score" data-id="${p.id}" placeholder="0">
      <button class="btn-rm" data-action="rm-player" data-id="${p.id}" title="${t('titleRemove')}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    </li>`).join('');
}

function renderLists() {
  const el = document.getElementById('savedListsEl');
  const names = Object.keys(S.savedLists);
  if (!names.length) {
    el.innerHTML = `<div class="empty" style="padding:18px 0">
      <div class="ei"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity=".35"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg></div><p>${t('noSavedLists')}</p></div>`;
    return;
  }
  el.innerHTML = names.map(n => `
    <div class="sitem">
      <div class="sitem-name">${esc(n)}</div>
      <span class="sitem-cnt">${S.savedLists[n].length}</span>
      <button class="btn-ld" data-action="load-list" data-name="${esc(n)}">${t('btnLoad')}</button>
      <button class="btn-dls" data-action="del-list" data-name="${esc(n)}" title="${t('btnDelete')}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg></button>
    </div>`).join('');
}

function renderTeams() {
  const out = document.getElementById('teamsOut');
  if (!genTeams) { out.innerHTML = ''; return; }

  const picked = movePickedPlayer;

  // Resolve picked player's name for the banner
  let pickedName = '';
  if (picked) {
    const src = picked.fromTeamIdx < 0
      ? genSubs.find(p => p.id === picked.id)
      : (genTeams[picked.fromTeamIdx] || []).find(p => p.id === picked.id);
    pickedName = src ? src.name : '';
  }

  // Banner shown while a player is selected
  const pickBanner = picked ? `
    <div class="pick-banner">
      <span class="pick-banner-txt">✋ <strong>${esc(pickedName)}</strong> — tap a team</span>
      ${picked.fromTeamIdx >= 0 ? `<button class="btn-pick-act" data-action="assign-to-queue">↩ Queue</button>` : ''}
      <button class="btn-pick-cancel" data-action="cancel-pick">✕</button>
    </div>` : '';

  // Queue card — doubles as a drop target when a team player is picked
  const queueIsTarget = picked && picked.fromTeamIdx >= 0;
  const queue = genSubs.length ? `
    <div class="queue-card${queueIsTarget ? ' queue-card--target' : ''}"
         ${queueIsTarget ? 'data-action="assign-to-queue"' : 'ondragover="event.preventDefault();this.classList.add(\'drag-over\')" ondragleave="this.classList.remove(\'drag-over\')" ondrop="handleQueueDrop(event)"'}>
      <div class="queue-hdr">${t('unassignedHdr')} (${genSubs.length})${queueIsTarget ? ' — tap to send here ↩' : ''}</div>
      ${genSubs.map(p => `
        <div class="q-item${picked && picked.id === p.id ? ' item--picked' : ''}"
             ${picked && picked.id === p.id ? '' : 'data-action="pick-player" data-id="' + p.id + '" data-from="-1"'}>
          <span class="q-name">${esc(p.name)}</span>
          ${p.skill ? `<span class="t-sc">${p.skill}</span>` : ''}
          ${picked && picked.id === p.id
            ? '<span class="pick-check">✓</span>'
            : `<span class="tap-hint">${t('tapToMove')}</span>`}
        </div>`).join('')}
    </div>` : (queueIsTarget ? `
    <div class="queue-empty-target" data-action="assign-to-queue">↩ Send to unassigned</div>` : '');

  const cards = genTeams.map((team, i) => {
    const col = COLORS[i % COLORS.length];
    const total = team.reduce((s, p) => s + (p.skill || 0), 0);
    const avg = team.length ? (total / team.length).toFixed(1) : '0';
    const isTarget = picked && picked.fromTeamIdx !== i;

    const members = team.map(p => `
      <div class="t-pl${picked && picked.id === p.id ? ' item--picked' : ''}"
           ${picked && picked.id === p.id ? '' : `data-action="pick-player" data-id="${p.id}" data-from="${i}"`}>
        <div class="t-dot" style="background:${col}"></div>
        <span class="t-pn">${esc(p.name)}</span>
        ${p.skill ? `<span class="t-sc">${p.skill}</span>` : ''}
        ${picked && picked.id === p.id
          ? '<span class="pick-check">✓</span>'
          : `<span class="tap-hint">${t('tapToMove')}</span>`}
      </div>`).join('');

    return `
      <div class="tcard${isTarget ? ' tcard--target' : ''}" data-team-idx="${i}"
           ${!picked ? `ondragover="event.preventDefault();this.classList.add('drag-over')" ondragleave="this.classList.remove('drag-over')" ondrop="handleTeamDrop(event,${i})"` : ''}>
        <div class="tcard-hdr" style="background:${col}">
          <span class="tname-lbl" data-action="rename-team" data-idx="${i}" title="Tap to rename">${esc(genTeamNames[i] || TNAMES[i] || (i+1))}</span>
          <span style="opacity:.85">${team.length} ${t('teamPlayers')}</span>
        </div>
        <div>${members || `<div style="padding:8px 14px;font-size:.85rem;color:var(--mu)">${t('emptyTeam')}</div>`}</div>
        ${total > 0 ? `<div class="tcard-ftr">${t('teamAvg')} <strong>${avg}</strong> · ${t('teamTotal')} <strong>${total}</strong></div>` : ''}
        ${isTarget ? `<button class="btn-move-here" data-action="assign-to-team" data-to="${i}">↓ Move here</button>` : ''}
      </div>`;
  }).join('');

  out.innerHTML = pickBanner + queue + cards;
}

function renameTeam(idx, spanEl) {
  const current = genTeamNames[idx] || TNAMES[idx] || String(idx + 1);
  const inp = document.createElement('input');
  inp.className = 'tname-inp';
  inp.value = current;
  inp.maxLength = 30;
  spanEl.replaceWith(inp);
  inp.focus();
  inp.select();
  function save() {
    const val = inp.value.trim() || current;
    genTeamNames[idx] = val;
    renderTeams();
  }
  inp.addEventListener('blur', save);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') inp.blur();
    if (e.key === 'Escape') { inp.value = current; inp.blur(); }
  });
}

function renderScores() {
  const el = document.getElementById('pnlScore');
  if (!el) return;
  if (!genTeams || !genTeams.length) {
    el.innerHTML = `<div class="sc-empty">
      <div class="ei"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity=".35"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg></div>
      <p>${t('noTeamsScore')}</p>
    </div>`;
    return;
  }
  const numTeams = genTeams.length;

  // Column headers
  const thCells = genTeams.map((team, i) => {
    const col  = COLORS[i % COLORS.length];
    const name = genTeamNames[i] || TNAMES[i] || `Team ${i + 1}`;
    return `<th class="sc-th"><div class="sc-th-inner" style="color:${col};border-bottom:2px solid ${col};padding-bottom:4px">${esc(name)}</div></th>`;
  }).join('');

  // Game rows
  const gameRows = scoreGames.map((game, gi) => {
    const rowVals = Array.from({length: numTeams}, (_, k) => Number(game[k]) || 0);
    const rowMax = Math.max(...rowVals);
    const hasRowScore = rowMax > 0;
    const cells = Array.from({length: numTeams}, (_, ti) => {
      const val = game[ti] !== undefined && game[ti] !== '' ? game[ti] : '';
      const isRowWin = hasRowScore && rowVals[ti] === rowMax;
      return `<td class="sc-td"><input class="sc-inp${isRowWin ? ' sc-inp--win' : ''}" type="number" min="0" max="9999" inputmode="numeric" value="${val}" placeholder="0" data-action="set-game-score" data-game="${gi}" data-team="${ti}"></td>`;
    }).join('');
    return `<tr class="sc-row">
      <td class="sc-game-lbl">G${gi + 1}</td>
      ${cells}
      <td class="sc-del-td"><button class="sc-del" data-action="del-game" data-game="${gi}">×</button></td>
    </tr>`;
  }).join('');

  // Totals
  const totals = new Array(numTeams).fill(0);
  scoreGames.forEach(game => {
    for (let ti = 0; ti < numTeams; ti++) totals[ti] += Number(game[ti]) || 0;
  });
  const maxTotal = Math.max(...totals);
  const totalCells = totals.map((total, i) => {
    const isLead = scoreGames.length > 0 && total > 0 && total === maxTotal;
    return `<td class="sc-tot-td${isLead ? ' sc-tot--lead' : ''}">${isLead ? '🏆 ' : ''}${total}</td>`;
  }).join('');

  el.innerHTML = `
    <div class="sc-bar">
      <span class="sc-title">${t('scoreTitle')}</span>
      <button class="btn-sc-reset" data-action="score-reset">${t('resetScores')}</button>
    </div>
    <div class="sc-table-wrap">
      <table class="sc-table">
        <thead><tr>
          <th class="sc-th-lbl"></th>
          ${thCells}
          <th class="sc-del-td"></th>
        </tr></thead>
        <tbody>${gameRows || `<tr><td colspan="${numTeams + 2}" class="sc-no-games">${t('noGamesYet')}</td></tr>`}</tbody>
        <tfoot><tr class="sc-total-row">
          <td class="sc-game-lbl sc-tot-lbl">${t('totalScore')}</td>
          ${totalCells}
          <td></td>
        </tr></tfoot>
      </table>
    </div>
    <div class="sc-add-wrap">
      <button class="btn-add-game" data-action="add-game">+ ${t('addGame')}</button>
    </div>`;
}

function updateScoreTotals() {
  if (!genTeams) return;
  const numTeams = genTeams.length;
  const totals = new Array(numTeams).fill(0);
  scoreGames.forEach(game => {
    for (let ti = 0; ti < numTeams; ti++) totals[ti] += Number(game[ti]) || 0;
  });
  const maxTotal = Math.max(...totals);
  // Update total row
  document.querySelectorAll('.sc-tot-td').forEach((td, i) => {
    if (i >= numTeams) return;
    const isLead = scoreGames.length > 0 && totals[i] > 0 && totals[i] === maxTotal;
    td.className = `sc-tot-td${isLead ? ' sc-tot--lead' : ''}`;
    td.textContent = `${isLead ? '🏆 ' : ''}${totals[i]}`;
  });
  // Update per-row game winners
  for (let gi = 0; gi < scoreGames.length; gi++) {
    const game = scoreGames[gi];
    const rowVals = Array.from({length: numTeams}, (_, k) => Number(game[k]) || 0);
    const rowMax = Math.max(...rowVals);
    const hasRowScore = rowMax > 0;
    for (let ti = 0; ti < numTeams; ti++) {
      const inp = document.querySelector(`.sc-inp[data-game="${gi}"][data-team="${ti}"]`);
      if (inp) inp.className = `sc-inp${hasRowScore && rowVals[ti] === rowMax ? ' sc-inp--win' : ''}`;
    }
  }
}

function addGame() {
  if (!genTeams) return;
  scoreGames.push(new Array(genTeams.length).fill(''));
  renderScores();
  setTimeout(() => {
    const inputs = document.querySelectorAll('.sc-inp');
    if (inputs.length) inputs[inputs.length - genTeams.length].focus();
  }, 60);
}

function delGame(idx) {
  scoreGames.splice(idx, 1);
  renderScores();
}

function updateSummary() {
  const active = S.players.filter(p => p.active);
  const n = active.length, numT = S.numTeams;
  const total = S.players.length;
  document.getElementById('hCount').textContent = total === 1 ? t('hCountPlayer') : t('hCountPlayers', total);
  document.getElementById('sumPlayers').textContent = n + (n < total ? ` / ${total}` : '');
  const warn = document.getElementById('alertWarn');
  const info = document.getElementById('alertInfo');

  if (n < numT) {
    document.getElementById('sumPerTeam').textContent = '—';
    warn.classList.toggle('hid', n === 0);
    info.classList.add('hid');
    return;
  }
  const per = Math.floor(n / numT), rem = n % numT;
  document.getElementById('sumPerTeam').textContent = per || '—';
  warn.classList.add('hid');
  if (rem > 0) {
    info.textContent = t('alertInfo');
    info.classList.remove('hid');
  } else {
    info.classList.add('hid');
  }
}

function updateGenBar() {
  const modeLbl = S.mode === 'balanced' ? t('modeBalanced') : t('modeRandom');
  document.getElementById('genBarModeLbl').textContent = modeLbl;
  document.getElementById('genBarTeamsLbl').textContent = S.numTeams + ' ' + t('teamsLabel');
}

function renderAll() {
  document.getElementById('tcNum').textContent = S.numTeams;
  document.getElementById('modeRandom').classList.toggle('on', S.mode === 'random');
  document.getElementById('modeBalanced').classList.toggle('on', S.mode === 'balanced');
  // Auto-open add panel when no players yet
  if (!S.players.length) {
    document.getElementById('addPanel').classList.add('on');
    document.getElementById('addBar').classList.add('open');
  }
  renderPlayers(); renderLists(); updateSummary(); updateGenBar();
  if (genTeams) {
    document.getElementById('resWrap').classList.remove('hid');
    renderTeams();
    renderScores();
  }
}

// ─────────────────────────────────────────────
// Events
// ─────────────────────────────────────────────

// Tab navigation
document.querySelectorAll('.nb').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nb').forEach(b => b.classList.remove('on'));
    document.querySelectorAll('.pnl').forEach(p => p.classList.remove('on'));
    btn.classList.add('on');
    document.getElementById(btn.dataset.pnl).classList.add('on');
    if (btn.dataset.pnl === 'pnlGenerate') {
      if (!genTeams) {
        document.getElementById('genPanel').classList.add('on');
        document.getElementById('genBar').classList.add('open');
      }
    }
    if (btn.dataset.pnl === 'pnlGenerate' && genTeams) {
      setTimeout(() => {
        document.getElementById('resWrap').scrollIntoView({ block: 'nearest' });
      }, 50);
    }
    if (btn.dataset.pnl === 'pnlScore') renderScores();
    if (btn.dataset.pnl === 'pnlLists') fetchCloudLists();
  });
});

// Click delegation
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]'); if (!el) return;
  const a = el.dataset.action;
  if (a === 'rm-player') removePlayer(parseInt(el.dataset.id));
  else if (a === 'tog-player') toggleActive(parseInt(el.dataset.id));
  else if (a === 'load-list') loadList(el.dataset.name);
  else if (a === 'del-list') deleteList(el.dataset.name);
  else if (a === 'pick-player') pickPlayerForMove(parseInt(el.dataset.id), parseInt(el.dataset.from));
  else if (a === 'assign-to-team') {
    if (!movePickedPlayer) return;
    const ti = parseInt(el.dataset.to);
    if (movePickedPlayer.fromTeamIdx < 0) moveSubToTeam(movePickedPlayer.id, ti);
    else movePlayerBetweenTeams(movePickedPlayer.id, movePickedPlayer.fromTeamIdx, ti);
  }
  else if (a === 'assign-to-queue') {
    if (movePickedPlayer && movePickedPlayer.fromTeamIdx >= 0)
      movePlayerToQueue(movePickedPlayer.id, movePickedPlayer.fromTeamIdx);
  }
  else if (a === 'cancel-pick') { movePickedPlayer = null; renderTeams(); }
  else if (a === 'cloud-load')   loadCloudList(el.dataset.name, el.dataset.hasPin === '1');
  else if (a === 'cloud-delete') deleteCloudList(el.dataset.name);
  else if (a === 'add-game') addGame();
  else if (a === 'del-game') delGame(parseInt(el.dataset.game));
  else if (a === 'score-reset') { scoreGames = []; renderScores(); }
  else if (a === 'rename-team') renameTeam(parseInt(el.dataset.idx), el);
});

// Score input delegation
document.addEventListener('input', e => {
  const sg = e.target.closest('[data-action="set-game-score"]');
  if (sg) {
    const gi = parseInt(sg.dataset.game), ti = parseInt(sg.dataset.team);
    if (scoreGames[gi]) { scoreGames[gi][ti] = sg.value; updateScoreTotals(); }
    return;
  }
  const el = e.target.closest('[data-action="set-score"]'); if (!el) return;
  setScore(parseInt(el.dataset.id), el.value);
});

// Mode
document.getElementById('modeRandom').addEventListener('click', () => {
  S.mode = 'random'; persist();
  document.getElementById('modeRandom').classList.add('on');
  document.getElementById('modeBalanced').classList.remove('on');
  updateGenBar();
});
document.getElementById('modeBalanced').addEventListener('click', () => {
  S.mode = 'balanced'; persist();
  document.getElementById('modeBalanced').classList.add('on');
  document.getElementById('modeRandom').classList.remove('on');
  updateGenBar();
});

// Teams +/-
document.getElementById('tcMinus').addEventListener('click', () => {
  if (S.numTeams > 2) {
    S.numTeams--;
    document.getElementById('tcNum').textContent = S.numTeams;
    persist(); updateSummary(); updateGenBar();
  }
});
document.getElementById('tcPlus').addEventListener('click', () => {
  if (S.numTeams < 20) {
    S.numTeams++;
    document.getElementById('tcNum').textContent = S.numTeams;
    persist(); updateSummary(); updateGenBar();
  }
});

// Add player
document.getElementById('genBarTog').addEventListener('click', () => {
  const open = document.getElementById('genPanel').classList.toggle('on');
  document.getElementById('genBar').classList.toggle('open', open);
});

document.getElementById('addBarTog').addEventListener('click', () => {
  const open = document.getElementById('addPanel').classList.toggle('on');
  document.getElementById('addBar').classList.toggle('open', open);
  if (open) setTimeout(() => document.getElementById('addNameInput').focus(), 300);
});

document.getElementById('addBtn').addEventListener('click', () => {
  const ni = document.getElementById('addNameInput');
  const si = document.getElementById('addScoreInput');
  const name = ni.value.trim();
  if (!name) { ni.focus(); return; }
  if (addPlayer(name, si.value)) {
    ni.value = ''; si.value = '';
    document.getElementById('addPanel').classList.remove('on');
    document.getElementById('addBar').classList.remove('open');
    renderPlayers(); updateSummary();
    toast(t('toastAdded', name));
  }
});
document.getElementById('addNameInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('addBtn').click();
});
document.getElementById('addScoreInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('addBtn').click();
});

// Bulk
document.getElementById('bulkTogBtn').addEventListener('click', () => {
  document.getElementById('bulkArea').classList.toggle('on');
});
document.getElementById('bulkAddBtn').addEventListener('click', () => {
  const ta = document.getElementById('bulkTa');
  const names = ta.value.trim().split(/\r?\n/).map(n => n.trim()).filter(Boolean);
  if (!names.length) return;
  names.forEach(n => addPlayer(n, 0));
  ta.value = '';
  document.getElementById('addPanel').classList.remove('on');
  document.getElementById('addBar').classList.remove('open');
  renderPlayers(); updateSummary();
  toast(t('toastPlayersAdded', names.length));
});

// Clear all
document.getElementById('clearAllBtn').addEventListener('click', () => {
  if (!S.players.length) return;
  if (!confirm(t('confirmClearAll', S.players.length))) return;
  S.players = []; genTeams = null; genSubs = []; genTeamNames = [];
  persist(); renderPlayers(); updateSummary();
  document.getElementById('resWrap').classList.add('hid');
  toast(t('toastCleared'));
});

// Generate
document.getElementById('genBtn').addEventListener('click', generate);
document.getElementById('regenBtn').addEventListener('click', generate);
document.getElementById('copyBtn').addEventListener('click', copyTeams);

// Save list
document.getElementById('saveListBtn').addEventListener('click', () => {
  const i = document.getElementById('listNameInput');
  saveList(i.value.trim()); i.value = '';
});
document.getElementById('listNameInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('saveListBtn').click();
});

// Export / Import
document.getElementById('expCsvBtn').addEventListener('click', expCsv);
document.getElementById('fileInput').addEventListener('change', e => {
  handleFile(e.target.files[0]); e.target.value = '';
});

// ─────────────────────────────────────────────
// Cloud lists
// ─────────────────────────────────────────────
const LISTS_API = 'api/lists.php';
let cloudListsCache = [];

async function syncToCloud(name) {
  const players = S.savedLists[name];
  if (!players) return;
  let pin = S.cloudPins[name];
  if (pin === undefined) {
    const input = prompt(t('promptPin', name));
    if (input === null) return;
    pin = input.trim();
    S.cloudPins[name] = pin;
    persist();
  }
  try {
    const res = await fetch(LISTS_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, players, pin })
    });
    const json = await res.json();
    if (!res.ok) {
      if (res.status === 403) {
        delete S.cloudPins[name];
        persist();
        toast(t('toastWrongPinSync', name));
      } else {
        toast(t('toastCloudFail', json.error || 'Server error'));
      }
      return;
    }
    fetchCloudLists();
  } catch (e) {
    toast('Cloud sync failed: ' + e.message);
  }
}

async function deleteCloudList(name) {
  if (!confirm(t('confirmCloudDelete', name))) return;
  try {
    const res = await fetch(LISTS_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', name })
    });
    const json = await res.json();
    if (!res.ok) { toast(t('toastCloudFail', json.error || 'Server error')); return; }
    toast(t('toastCloudDeleted', name));
    fetchCloudLists();
  } catch (e) {
    toast(t('toastCloudFail', e.message));
  }
}

async function loadCloudList(name, hasPin) {
  let pin = S.cloudPins[name] !== undefined ? S.cloudPins[name] : null;
  if (hasPin && pin === null) {
    const input = prompt(t('promptEnterPin', name));
    if (input === null) return;
    pin = input.trim();
  }
  try {
    const url = `${LISTS_API}?name=${encodeURIComponent(name)}&pin=${encodeURIComponent(pin || '')}`;
    const res = await fetch(url);
    const json = await res.json();
    if (!res.ok) {
      if (res.status === 403) {
        if (S.cloudPins[name] !== undefined) { delete S.cloudPins[name]; persist(); }
        toast(t('toastWrongPin'));
      } else {
        toast(t('toastLoadFail', json.error || 'Not found'));
      }
      return;
    }
    if (!Array.isArray(json)) throw new Error('Invalid data');
    const doRep = S.players.length === 0
      || confirm(t('confirmCloudLoad', name, json.length));
    if (doRep) { S.players = []; S.nextId = 1; }
    json.forEach(p => S.players.push({ id: S.nextId++, name: p.name, skill: p.skill || 0, active: true }));
    genTeams = null; genSubs = []; genTeamNames = [];
    if (hasPin && pin) S.cloudPins[name] = pin;
    persist(); renderAll();
    toast(t('toastCloudLoaded', name));
  } catch (e) {
    toast(t('toastLoadFail', e.message));
  }
}

async function fetchCloudLists() {
  const el = document.getElementById('cloudListsEl');
  if (!el) return;
  el.innerHTML = `<div class="cl-loading">${t('cloudLoading')}</div>`;
  try {
    const res = await fetch(LISTS_API);
    cloudListsCache = await res.json();
    renderCloudLists();
  } catch (e) {
    el.innerHTML = `<div class="cl-err">${t('cloudError')}</div>`;
  }
}

function renderCloudLists() {
  const el = document.getElementById('cloudListsEl');
  if (!el) return;
  if (!Array.isArray(cloudListsCache) || !cloudListsCache.length) {
    el.innerHTML = `<div class="cl-empty">${t('cloudEmpty')}</div>`;
    return;
  }
  el.innerHTML = cloudListsCache.map(l => `
    <div class="cl-item">
      <div class="cl-info">
        <span class="cl-name">${esc(l.name)}</span>
        <span class="cl-cnt">${l.player_cnt} ${t('teamPlayers')}</span>
      </div>
      ${+l.has_pin ? '<svg class="cl-lock" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>' : ''}
      <button class="btn-cl-load" data-action="cloud-load" data-name="${esc(l.name)}" data-has-pin="${+l.has_pin}">${t('btnCloudLoad')}</button>
      ${!+l.has_pin ? `<button class="btn-cl-del" data-action="cloud-delete" data-name="${esc(l.name)}" title="${t('btnCloudDelete')}">&#128465;</button>` : ''}
    </div>`).join('');
}

// ─────────────────────────────────────────────
// i18n — apply static labels to the DOM
// ─────────────────────────────────────────────
function setTxt(id, val) { const e = document.getElementById(id); if (e) e.textContent = val; }
function setPh(id, val)  { const e = document.getElementById(id); if (e) e.placeholder  = val; }

function applyI18n() {
  // Topbar
  setTxt('appTitle',      t('appTitle'));
  setTxt('langToggleBtn', t('langToggle'));

  // Nav
  setTxt('navPlayers',  t('navPlayers'));
  setTxt('navGenerate', t('navGenerate'));
  setTxt('navLists',    t('navLists'));

  // Players tab
  setPh('addNameInput',  t('playerNamePh'));
  setPh('addScoreInput', t('scorePh'));
  setTxt('addBarTogLbl', t('addPlayerBar'));
  setTxt('addBtnLbl',   t('btnAdd'));
  setTxt('bulkTogBtn',  '+ ' + t('bulkTogBtn').replace(/^\+ ?/, ''));
  setPh('bulkTa',       t('bulkPh'));
  setTxt('bulkAddBtn',  t('btnAddAll'));
  setTxt('clearAllBtn', t('clearAll'));

  // Generate tab
  setTxt('distModeLbl',      t('distMode'));
  setTxt('modeRandomLbl',    t('modeRandom'));
  setTxt('modeRandomDesc',   t('modeRandomDesc'));
  setTxt('modeBalancedLbl',  t('modeBalanced'));
  setTxt('modeBalancedDesc', t('modeBalancedDesc'));
  setTxt('numTeamsLbl',      t('numTeams'));
  setTxt('teamsLabel',       t('teamsLabel'));
  setTxt('sumPlayersLbl',    t('sumPlayers'));
  setTxt('sumPerTeamLbl',    t('sumPerTeam'));
  setTxt('alertWarn',        t('alertWarn'));
  setTxt('genBtnLbl',        t('btnGenerate'));
  updateGenBar();
  setTxt('resTitle',         t('resTitle'));
  setTxt('redoBtnLbl',       t('btnRedo'));
  setTxt('copyBtnLbl',       t('btnCopy'));

  // Score tab
  setTxt('navScore', t('navScore'));
  renderScores();

  // Lists tab
  setTxt('saveAsListLbl',   t('saveAsList'));
  setPh('listNameInput',    t('listNamePh'));
  setTxt('saveListBtnLbl',  t('btnSave'));
  setTxt('savedListsLbl',   t('savedLists'));
  setTxt('importExportLbl', t('importExport'));
  setTxt('importCsvLbl',    t('btnImportCsv'));
  setTxt('exportCsvBtn',    t('btnExportCsv'));
  setTxt('cloudListsLbl',   t('cloudLists'));
  setTxt('cloudNote',       t('cloudNote'));

  // Re-render dynamic parts that contain translated strings
  renderPlayers();
  renderLists();
  if (genTeams) renderTeams();
  updateSummary();
}

// Lang toggle button
const _langBtn = document.getElementById('langToggleBtn');
if (_langBtn) _langBtn.addEventListener('click', () => {
  setLang(activeLang === 'en' ? 'mn' : 'en');
  applyI18n();
});

// ─────────────────────────────────────────────
// Init
// ─────────────────────────────────────────────
loadState();
renderAll();
applyI18n();
