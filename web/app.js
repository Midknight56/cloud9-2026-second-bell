import { chanceLineFor, elsewhereTells, featuredTell, gradeInfo, groupFor, keepWhole, loadData, mapsFor, monogram, queueKey, rowsByHit, teamList, tellSentence, title, usualWords, } from './model.js';
import { hiddenByKind, parseHash, visibleTells, writeHash } from './state.js';
import { queuedKey, queueFromJson } from './queue-parts.js';
import { renderDetail } from './view-detail.js';
import { renderMethod, renderQueue, renderSheet } from './view-queue.js';
const root = document.querySelector('#app');
const updates = document.querySelector('#updates');
// Safari on an iPhone can zoom in when a finger opens a box with small letters, and the page then stays zoomed. This stops it there. Two fingers still zoom.
if (/iPhone.+Version\//.test(navigator.userAgent))
    document.querySelector('meta[name="viewport"]').content += ', maximum-scale=1';
const esc = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
})[character]);
let data;
let state;
function teamKey(team, circuit) {
    return encodeURIComponent(JSON.stringify([team, circuit]));
}
function selectedTeam(data, current, fallback) {
    if (current && teamList(data).some((entry) => entry.team === current.team && entry.circuit === current.circuit)) {
        return current;
    }
    return { team: fallback.team, circuit: fallback.circuit };
}
function firstIndex(group, current) {
    return group && visibleTells(group, current).length ? 0 : null;
}
function storedQueue() {
    try {
        return Object.fromEntries(queueFromJson(sessionStorage.getItem('second-bell-queue') ?? '[]')
            .map((item) => ({ ...item, key: queuedKey(item, item.tell) }))
            .map((item) => [item.key, item]));
    }
    catch {
        return {};
    }
}
function mapForTeam(data, team) {
    return team ? mapsFor(data, team.team, team.circuit)[0]?.map ?? null : null;
}
function containsValidHashValue(text) {
    const params = new URLSearchParams(text.startsWith('#') ? text.slice(1) : text);
    const grade = params.get('grade');
    const kind = params.get('kind');
    const tell = params.get('tell');
    return Boolean((params.get('team')?.trim() && params.get('circuit')?.trim()) ||
        params.get('map')?.trim() ||
        (grade && ['watch', 'likely', 'proven'].includes(grade)) ||
        (kind && ['all', 'when', 'where'].includes(kind)) ||
        (tell && /^(0|[1-9]\d*)$/.test(tell) && Number.isSafeInteger(Number(tell))));
}
function initialState(data) {
    const featured = featuredTell(data);
    if (!featured)
        throw new Error('No tell is available');
    const parsed = parseHash(location.hash);
    const hasHash = containsValidHashValue(location.hash);
    let team = { team: featured.group.team, circuit: featured.group.circuit };
    if (hasHash)
        team = selectedTeam(data, parsed.team, featured.group);
    const mapExists = parsed.map && groupFor(data, team.team, team.circuit, parsed.map);
    const map = (hasHash && mapExists ? parsed.map : null) ?? mapForTeam(data, team) ?? featured.group.map;
    let next = {
        team,
        map,
        minGrade: hasHash ? parsed.minGrade : 'likely',
        kind: hasHash ? parsed.kind : 'all',
        selected: null,
        queue: storedQueue(),
    };
    const group = groupFor(data, team.team, team.circuit, map);
    const list = group ? visibleTells(group, next) : [];
    if (!hasHash && group === featured.group) {
        if (!list.includes(featured.tell)) {
            next = { ...next, minGrade: featured.tell.grade === 'strict' ? 'proven' : featured.tell.grade };
        }
        const featuredList = group ? visibleTells(group, next) : [];
        next.selected = Math.max(0, featuredList.indexOf(featured.tell));
    }
    else {
        next.selected = parsed.selected !== null && parsed.selected < list.length ? parsed.selected : firstIndex(group, next);
    }
    return next;
}
function currentGroup() {
    return state.team && state.map ? groupFor(data, state.team.team, state.team.circuit, state.map) : undefined;
}
function option(value, label, selected) {
    return `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
}
function teamOptions() {
    const teams = teamList(data);
    const cloud9 = teams.filter((entry) => entry.team.toLowerCase().includes('cloud9'));
    const others = teams.filter((entry) => !entry.team.toLowerCase().includes('cloud9'));
    const render = (entries) => entries.map((entry) => option(teamKey(entry.team, entry.circuit), entry.label, state.team?.team === entry.team && state.team.circuit === entry.circuit)).join('');
    return `<optgroup label="Cloud9">${render(cloud9)}</optgroup><optgroup label="All teams">${render(others)}</optgroup>`;
}
function controls() {
    const cloud9 = teamList(data).filter((entry) => entry.team.toLowerCase().includes('cloud9') && entry.groups > 0);
    const maps = state.team ? mapsFor(data, state.team.team, state.team.circuit) : [];
    const mapOptions = maps.map((entry) => option(entry.map, `${title(entry.map)} · ${entry.tells} strong`, entry.map === state.map)).join('');
    return `<section class="controls" aria-label="Tell filters">
    <label class="picker"><span>Team</span><select id="team" aria-label="Team">${teamOptions()}</select></label>
    <div class="self-pickers" role="group" aria-label="Our tells">${cloud9.map((entry, index) => `<button id="self-${index}" type="button" data-team="${esc(teamKey(entry.team, entry.circuit))}" aria-label="Our tells: ${esc(entry.label)}" aria-pressed="${state.team?.team === entry.team && state.team.circuit === entry.circuit}">Our tells: ${esc(entry.label)}</button>`).join('')}</div>
    <label class="picker"><span>Map</span><select id="map" aria-label="Map">${mapOptions}</select></label>
    <fieldset id="grade" class="choice-group"><legend>Signal strength</legend>
      <label><input id="grade-proven" type="radio" name="grade" value="proven"${state.minGrade === 'proven' ? ' checked' : ''}>Strong and up</label>
      <label><input id="grade-likely" type="radio" name="grade" value="likely"${state.minGrade === 'likely' ? ' checked' : ''}>Likely and up</label>
      <label><input id="grade-watch" type="radio" name="grade" value="watch"${state.minGrade === 'watch' ? ' checked' : ''}>All</label>
    </fieldset>
    <fieldset id="kind" class="choice-group"><legend>Signal type</legend>
      <label><input id="kind-all" type="radio" name="kind" value="all"${state.kind === 'all' ? ' checked' : ''}>All signals</label>
      <label><input id="kind-when" type="radio" name="kind" value="when"${state.kind === 'when' ? ' checked' : ''}>When</label>
      <label><input id="kind-where" type="radio" name="kind" value="where"${state.kind === 'where' ? ' checked' : ''}>Where from</label>
    </fieldset>
  </section>`;
}
function listMarkup(group) {
    if (!group || !state.team || !state.map)
        return '<p>No tell found for this team and map at this bar.</p>';
    const list = visibleTells(group, state);
    const siteSplit = Object.entries(group.siteSplit)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([site, count]) => `${site} ${count}`)
        .join(' · ');
    const items = list.map((tell, index) => {
        const when = tell.kind === 'any' ? 'first 20 s' : tell.kind === 'band' ? (tell.band === 'mid' ? '8 to 20 s' : 'before 8 s') : `from ${data.maps[group.map]?.zones?.[(tell.zone?.[1] ?? 0) * 3 + (tell.zone?.[0] ?? 0)] ?? 'a map area'}`;
        const extra = tell.holds ? ' · holds if any one series is removed' : '';
        const shortUsual = `${tell.series} series · usual ${Math.round(100 * tell.usual)}%, with signal ${Math.round(100 * tell.share)}%${extra}`;
        return `<li><button class="tell" id="tell-${index}" type="button" data-tell="${index}" aria-pressed="${state.selected === index}">
      <span class="rk${index > 8 ? ' two' : ''}" aria-hidden="true">${index + 1}</span>
      <span class="mono g-${esc(tell.grade)}" aria-hidden="true">${esc(monogram(tell.agent))}</span>
      <span class="tell-main">
        <span class="t1" aria-hidden="true">${esc(title(tell.agent))}'s ${esc(title(tell.ability))}</span>
        <span class="t2" aria-hidden="true">${keepWhole(esc(when))} <span class="keep"><i>plants at</i> <b>${esc(tell.site)}</b></span></span>
        <span class="tell-sentence visually-hidden">${esc(tellSentence(group, tell, data.maps[group.map]))} Grade: ${esc(gradeInfo(tell.grade).label)}.</span>
        <span class="meter" aria-hidden="true"><i style="width:${Math.round(100 * tell.share)}%"></i></span>
        <small>${esc(shortUsual)}</small>
      </span>
      <span class="score" aria-hidden="true"><b>${esc(tell.hits)}</b><em>/${esc(tell.rounds)}</em><span class="grade g-${esc(tell.grade)}">${esc(gradeInfo(tell.grade).label)}</span></span>
    </button></li>`;
    }).join('');
    const lowerCount = Math.max(0, visibleTells(group, { ...state, minGrade: 'watch' }).length - list.length);
    const hiddenCount = hiddenByKind(group, state);
    const empty = list.length
        ? ''
        : hiddenCount
            ? `<p class="empty-tells">No tell of this type for ${esc(group.team)} on ${esc(title(group.map))} at this bar. The type filter hides ${esc(hiddenCount)} other ${hiddenCount === 1 ? 'tell' : 'tells'}.</p><button id="all-types" type="button">Show all types</button>`
            : `<p class="empty-tells">No tell found for ${esc(group.team)} on ${esc(title(group.map))} at this bar. Their opening does not give away the site.</p>${lowerCount ? `<button id="lower" type="button">Show ${esc(lowerCount)} lower ${lowerCount === 1 ? 'tell' : 'tells'}</button>` : ''}`;
    return `<section id="tells" aria-labelledby="tells-heading">
    <div class="section-heading"><h2 id="tells-heading">${esc(group.team)} on ${esc(title(group.map))}</h2>
      <p class="meta">${esc(group.rounds.toLocaleString('en-US'))} attack rounds · <span class="keep">${esc(siteSplit)}</span></p></div>
    ${empty}<ol class="tell-list">${items}</ol>
  </section>`;
}
function ticker(group) {
    const list = elsewhereTells(data, group && state.team ? { team: group.team, circuit: group.circuit, map: group.map } : null, 3);
    if (!list.length)
        return '';
    const items = list.map((entry, index) => {
        const tell = entry.tell;
        const circuit = entry.group.circuit !== 'VCT' ? ` ${entry.group.circuit}` : '';
        return `<li><button type="button" class="ticker-item" id="elsewhere-${index}" data-elsewhere="${index}"><b>${esc(tell.hits)}/${esc(tell.rounds)}</b> <span>${esc(entry.group.team)}${esc(circuit)} ${esc(title(entry.group.map))}</span> <em>${esc(title(tell.agent))}'s ${esc(title(tell.ability))}, plants at&nbsp;${esc(tell.site)}</em></button></li>`;
    }).join('');
    return `<nav id="ticker" class="ticker" aria-label="Strongest tells elsewhere"><span class="ticker-tag">Strongest elsewhere</span><ul>${items}</ul></nav>`;
}
let counted = false;
function countUp() {
    if (counted)
        return;
    counted = true;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    const targets = [...root.querySelectorAll('[data-count]')];
    const start = performance.now();
    const duration = 900;
    const tick = (now) => {
        const k = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - k) ** 3;
        for (const el of targets)
            el.textContent = String(Math.round(Number(el.dataset.count) * eased));
        if (k < 1)
            requestAnimationFrame(tick);
    };
    for (const el of targets)
        el.textContent = '0';
    requestAnimationFrame(tick);
}
function render() {
    const group = currentGroup();
    const lead = featuredTell(data);
    if (!lead)
        throw new Error('No tell is available');
    const counts = data.tells.counts;
    const years = data.tells.range.map((date) => date.slice(0, 4));
    const sideMap = state.map ? title(state.map) : '';
    const circuit = state.team?.circuit && state.team.circuit !== 'VCT' ? state.team.circuit : '';
    const teamName = (state.team?.team ?? '').replace(new RegExp(`\\s*${circuit}$`), '');
    const leadTell = lead.tell;
    root.innerHTML = `<header class="top bug">
    <div class="brand"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 17H12L16 7V26L20 17H34M6 24H20L24 14V33L28 24H34" stroke="currentColor" stroke-width="3" stroke-linejoin="round" fill="none"/></svg><span>Second Bell</span></div>
    <div class="ctx">
      <span class="ctx-label">Now showing</span><span class="team">${esc(teamName)}</span>${circuit ? `<span class="circuit">${esc(circuit)}</span>` : ''}
      <i class="sep" aria-hidden="true">&#9656;</i><span class="where">${esc(sideMap)}</span>
      <i class="sep" aria-hidden="true">&#9656;</i><span class="where">Attack</span>
      ${group ? `<span class="pill">${esc(group.rounds.toLocaleString('en-US'))} attack rounds</span>` : ''}
      <span class="pill tagline">Opening tells: what a team's first 20 seconds give away.</span>
    </div>
    <p class="dataset"><i class="live" aria-hidden="true"></i>${esc(counts.rounds.toLocaleString('en-US'))} rounds · ${esc(counts.series.toLocaleString('en-US'))} series · ${esc(years[0])} to ${esc(years[1])}</p>
  </header>
  <section id="lead" class="lead" aria-labelledby="lead-finding">
    <div class="lead-count" aria-hidden="true"><b data-count="${esc(leadTell.hits)}">${esc(leadTell.hits)}</b><span>/${esc(leadTell.rounds)}</span></div>
    <div class="lead-text">
      <p class="eyebrow">Strongest timing tell of all teams</p>
      <h1 id="lead-finding" class="finding">${keepWhole(esc(tellSentence(lead.group, lead.tell, data.maps[lead.group.map])))}</h1>
      <p class="usual">${esc(usualWords(lead.group, lead.tell))}</p>
      <p class="chance">${esc(chanceLineFor(data.tells, lead.tell))}</p>
    </div>
    <button id="open-lead" class="primary" type="button">Open this tell</button>
  </section>
  ${controls()}
  <div class="work-area">
    ${listMarkup(group)}
    <div id="detail">${renderDetail(state, data)}</div>
    ${renderQueue(state, data)}
  </div>
  ${ticker(group)}
  ${renderMethod(data)}
  ${renderSheet(state, data)}`;
    countUp();
}
function announce() {
    const group = currentGroup();
    const count = group ? visibleTells(group, state).length : 0;
    const subject = state.team?.team ?? 'team';
    const map = state.map ? title(state.map) : 'map';
    updates.textContent = `Showing ${count} ${count === 1 ? 'tell' : 'tells'} for ${subject} on ${map}`;
}
function commit(next, focusId, scrollDetail = false) {
    state = next;
    render();
    history.replaceState(null, '', writeHash(state));
    announce();
    root.querySelector(`#${CSS.escape(focusId)}`)?.focus({ preventScroll: true });
    if (scrollDetail) {
        const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        root.querySelector('.detail-head')?.scrollIntoView({ block: 'start', behavior });
    }
}
function reloadError() {
    root.innerHTML = '<section class="load-error" role="alert"><p>The data could not be loaded. Reload the page.</p><button id="reload" type="button">Reload</button></section>';
}
root.addEventListener('change', (event) => {
    const control = event.target;
    if (!(control instanceof HTMLSelectElement || control instanceof HTMLInputElement))
        return;
    if (control instanceof HTMLInputElement && control.type === 'checkbox' && control.dataset.queue !== undefined) {
        const group = currentGroup();
        const tell = selectedTell();
        const key = control.dataset.queue;
        const row = tell?.rows.find((item) => queueKey(item) === key);
        if (!group || !tell || !row)
            return;
        const queue = { ...state.queue };
        const item = queueItem(group, tell, row);
        if (control.checked)
            queue[item.key] = item;
        else
            delete queue[item.key];
        state = { ...state, queue };
        persistQueue();
        refreshQueueViews();
        updateQueueCheckboxes();
        updates.textContent = control.checked
            ? `Added round ${row.round} to the review queue`
            : `Removed round ${row.round}`;
    }
    else if (control.id === 'team') {
        let selected;
        try {
            selected = JSON.parse(decodeURIComponent(control.value));
        }
        catch {
            return;
        }
        const team = { team: selected[0], circuit: selected[1] };
        const next = { ...state, team, map: mapForTeam(data, team), selected: null };
        next.selected = firstIndex(currentGroupFor(data, next), next);
        commit(next, control.id);
    }
    else if (control.id === 'map') {
        const next = { ...state, map: control.value, selected: null };
        next.selected = firstIndex(currentGroupFor(data, next), next);
        commit(next, control.id);
    }
    else if (control.name === 'grade') {
        const next = { ...state, minGrade: control.value, selected: null };
        next.selected = firstIndex(currentGroupFor(data, next), next);
        commit(next, control.id);
    }
    else if (control.name === 'kind') {
        const next = { ...state, kind: control.value, selected: null };
        next.selected = firstIndex(currentGroupFor(data, next), next);
        commit(next, control.id);
    }
});
function currentGroupFor(data, current) {
    return current.team && current.map ? groupFor(data, current.team.team, current.team.circuit, current.map) : undefined;
}
function selectedTell() {
    const group = currentGroup();
    return group && state.selected !== null ? visibleTells(group, state)[state.selected] : undefined;
}
function queueItem(group, tell, row) {
    const sentence = tellSentence(group, tell, data.maps[group.map]);
    return {
        key: queuedKey(row, sentence),
        team: group.team,
        map: group.map,
        tell: sentence,
        sid: row.sid,
        number: row.number,
        round: row.round,
        date: row.date,
        opp: row.opp,
        site: row.site,
        hit: row.hit,
    };
}
function persistQueue() {
    try {
        sessionStorage.setItem('second-bell-queue', JSON.stringify(Object.values(state.queue)));
    }
    catch {
        // Storage can be blocked by the browser.
    }
}
function refreshQueueViews() {
    const queue = root.querySelector('#queue');
    const sheet = root.querySelector('#sheet');
    if (queue)
        queue.outerHTML = renderQueue(state, data);
    if (sheet)
        sheet.outerHTML = renderSheet(state, data);
}
function updateQueueCheckboxes() {
    const group = currentGroup();
    const tell = selectedTell();
    if (!group || !tell)
        return;
    root.querySelectorAll('input[data-queue]').forEach((input) => {
        const row = tell.rows.find((item) => queueKey(item) === input.dataset.queue);
        input.checked = Boolean(row && state.queue[queueItem(group, tell, row).key]);
    });
}
function addRowsToQueue(rows) {
    const group = currentGroup();
    const tell = selectedTell();
    if (!group || !tell)
        return;
    const queue = { ...state.queue };
    let added = 0;
    for (const row of rows) {
        const item = queueItem(group, tell, row);
        if (!queue[item.key])
            added += 1;
        queue[item.key] = item;
    }
    state = { ...state, queue };
    persistQueue();
    refreshQueueViews();
    updateQueueCheckboxes();
    updates.textContent = `Added ${added} ${added === 1 ? 'round' : 'rounds'} to the review queue`;
}
function removeQueuedItem(button) {
    const key = button.dataset.unqueue;
    const item = key !== undefined && Object.hasOwn(state.queue, key) ? state.queue[key] : undefined;
    if (key === undefined || !item)
        return;
    const buttons = [...root.querySelectorAll('button[data-unqueue]')];
    const index = buttons.indexOf(button);
    const queue = { ...state.queue };
    delete queue[key];
    state = { ...state, queue };
    persistQueue();
    refreshQueueViews();
    updateQueueCheckboxes();
    updates.textContent = `Removed round ${item.round}`;
    const nextButtons = root.querySelectorAll('button[data-unqueue]');
    const next = nextButtons[Math.min(index, nextButtons.length - 1)];
    const focusTarget = next ?? root.querySelector('#queue-heading');
    focusTarget?.focus({ preventScroll: true });
}
function clearQueue() {
    state = { ...state, queue: {} };
    persistQueue();
    refreshQueueViews();
    updateQueueCheckboxes();
    updates.textContent = 'Queue cleared';
    root.querySelector('#queue-heading')?.focus({ preventScroll: true });
}
// Safari gives no focus to a button that a mouse or a finger presses. The part that gets the focus next then shows a frame, as if a key
// had moved there. So after such a press the frames wait for the next key.
for (const sign of ['pointerdown', 'keydown']) {
    addEventListener(sign, () => document.documentElement.toggleAttribute('data-hand', sign === 'pointerdown'), true);
}
root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button)
        return;
    if (button.dataset.unqueue !== undefined) {
        removeQueuedItem(button);
    }
    else if (button.id === 'clear-queue') {
        clearQueue();
    }
    else if (button.id === 'print-sheet') {
        window.print();
    }
    else if (button.id === 'queue-misses' || button.id === 'queue-all') {
        const tell = selectedTell();
        if (!tell)
            return;
        const { hits, misses } = rowsByHit(tell);
        addRowsToQueue(button.id === 'queue-misses' ? misses : [...hits, ...misses]);
    }
    else if (button.id === 'reload') {
        location.reload();
    }
    else if (button.id === 'open-lead') {
        const lead = featuredTell(data);
        if (!lead)
            return;
        const team = { team: lead.group.team, circuit: lead.group.circuit };
        let next = { ...state, team, map: lead.group.map, kind: 'all' };
        if (gradeInfo(lead.tell.grade).order < gradeInfo(next.minGrade).order) {
            next.minGrade = lead.tell.grade === 'strict' ? 'proven' : lead.tell.grade;
        }
        const list = visibleTells(lead.group, next);
        next.selected = list.indexOf(lead.tell);
        commit(next, button.id, true);
    }
    else if (button.dataset.elsewhere !== undefined) {
        const lead = elsewhereTells(data, currentGroup() && state.team && state.map ? { team: state.team.team, circuit: state.team.circuit, map: state.map } : null, 3)[Number(button.dataset.elsewhere)];
        if (!lead)
            return;
        const team = { team: lead.group.team, circuit: lead.group.circuit };
        const next = { ...state, team, map: lead.group.map, kind: 'all', minGrade: 'likely', selected: null };
        next.selected = Math.max(0, visibleTells(lead.group, next).indexOf(lead.tell));
        commit(next, 'open-lead', true);
    }
    else if (button.dataset.team) {
        let selected;
        try {
            selected = JSON.parse(decodeURIComponent(button.dataset.team));
        }
        catch {
            return;
        }
        const team = { team: selected[0], circuit: selected[1] };
        const next = { ...state, team, map: mapForTeam(data, team), selected: null };
        next.selected = firstIndex(currentGroupFor(data, next), next);
        commit(next, button.id);
    }
    else if (button.id === 'lower') {
        const next = { ...state, minGrade: 'watch', selected: null };
        next.selected = firstIndex(currentGroupFor(data, next), next);
        commit(next, 'grade-watch');
    }
    else if (button.id === 'all-types') {
        const next = { ...state, kind: 'all', selected: null };
        next.selected = firstIndex(currentGroupFor(data, next), next);
        commit(next, 'kind-all');
    }
    else if (button.dataset.tell !== undefined) {
        // Where the list stands above the rounds, a press on a tell brings its rounds into view
        commit({ ...state, selected: Number(button.dataset.tell) }, button.id, matchMedia('(max-width: 979px)').matches);
    }
});
window.addEventListener('hashchange', () => {
    if (!data || location.hash === writeHash(state))
        return;
    state = { ...initialState(data), queue: state.queue };
    render();
    announce();
});
void loadData(fetch).then((loaded) => {
    data = loaded;
    state = initialState(data);
    render();
    announce();
}).catch(reloadError);
