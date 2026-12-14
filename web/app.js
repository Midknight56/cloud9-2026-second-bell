"use strict";
const root = document.querySelector('#app');
// This node stays mounted while the study rerenders.
const updates = document.querySelector('#updates');
function announce(text) {
    updates.textContent = text;
}
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const el = (selector) => document.querySelector(selector);
const option = (id, text, current) => '<option value="' +
    esc(id) +
    '" ' +
    (id === current ? 'selected' : '') +
    '>' +
    esc(text) +
    '</option>';
let cards = [], historyMode = false, report = {}, ix = 0;
function redraw(source) {
    const oldId = source?.id || document.activeElement?.id;
    const x = window.scrollX, y = window.scrollY;
    const keepDetails = !['study', 'contrast', 'reset'].includes(oldId || '');
    const expanded = keepDetails
        ? ['.evidence', '.method'].filter((selector) => el(selector)?.hasAttribute('open'))
        : [];
    render();
    for (const selector of expanded)
        el(selector)?.setAttribute('open', '');
    if (oldId)
        document.getElementById(oldId)?.focus({ preventScroll: true });
    window.scrollTo(x, y);
}
function notice() {
    return ('<span class="source"' +
        (historyMode ? '' : ' data-practice') +
        '>' +
        (historyMode ? 'Historical study · Local use' : 'Practice · Invented data') +
        '</span>');
}
function method(text) {
    return ('<details class="method"><summary>How to read this study</summary><div class="manual"><p>' +
        text +
        '</p>' +
        (historyMode
            ? '<h3>Import checks</h3><ul>' +
                Object.entries(report)
                    .map(([k, n]) => '<li>' + esc(k) + ' · ' + esc(n) + '</li>')
                    .join('') +
                '</ul>'
            : '<p>Names and events in practice mode are invented. This exercise demonstrates the calculation. It does not describe a real match.</p>') +
        '</div></details>');
}
function showRecovery() {
    announce('');
    cards = [];
    historyMode = false;
    report = {};
    chosen.clear();
    root.innerHTML =
        '<section role="alert"><h2>Study unavailable</h2><p>Check the local server and case file, then retry.</p><button id="retry">Retry</button></section>';
    el('#retry')?.focus();
    el('#retry')?.addEventListener('click', (event) => {
        event.stopPropagation();
        location.reload();
    });
}
// A failed selection or redraw must never leave another study's print action available.
function onStudy(type, handle) {
    root.addEventListener(type, (event) => {
        if (!cards[ix])
            return;
        try {
            handle(event);
        }
        catch {
            showRecovery();
        }
    });
}
const label = (value) => typeof value === 'string' && value.trim().length > 0;
const count = (n) => Number.isSafeInteger(n) && n >= 0;
function calendarDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-'))
        return false;
    const t = Date.parse(value);
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === value;
}
function dateRange(dates) {
    return Array.isArray(dates) && dates.length === 2 && dates.every(calendarDate) && dates[0] <= dates[1];
}
const counts = (values) => !!values && typeof values === 'object' && !Array.isArray(values) && Object.values(values).every(count);
// Percentages are rounded independently. Preserve the exact sign even when the
// displayed difference rounds to zero. A game contributes pairs / (count - 1).
const rounded = (shown, exact) => Number.isFinite(shown) && Number.isInteger(shown * 10) && Math.abs(shown - exact) <= 0.050000001;
const gameId = (g) => g.series + '/' + g.number;
// Displayed timestamps are floored. Same-band ordering and an event in
// the last band depend on fractions of a second that the viewer never gets.
function bandResult(at, timeline, gap) {
    let possible = false;
    for (const second of timeline) {
        const delta = second - at;
        if (delta > 0 && delta < gap)
            return 'certain';
        if (delta === 0 || delta === gap)
            possible = true;
    }
    return possible ? 'possible' : 'outside';
}
function feasible(rows, gap, pairs) {
    let lower = 0, upper = 0;
    for (const [i, r] of rows.entries()) {
        for (const [j, other] of rows.entries()) {
            const outcome = bandResult(r.at, other.b, gap);
            if (j === i || j === (i + 1) % rows.length) {
                const hit = i === j ? r.hit : r.mixedHit;
                if (hit ? outcome === 'outside' : outcome === 'certain')
                    return false;
                if (i !== j && hit) {
                    lower++;
                    upper++;
                }
            }
            else {
                if (outcome === 'certain')
                    lower++;
                if (outcome !== 'outside')
                    upper++;
            }
        }
    }
    return lower <= pairs && pairs <= upper;
}
function expands(previous, next) {
    return previous.eligible === next.eligible && previous.anchors === next.anchors &&
        previous.n === next.n && previous.raw - previous.hit <= next.raw - next.hit &&
        previous.games.every((prior, i) => {
            const current = next.games[i];
            return current && gameId(prior) === gameId(current) && prior.count === current.count &&
                prior.pairs <= current.pairs;
        });
}
function sameStudy(previous, next, oldGap, newGap) {
    // A newly counted use lies strictly after the earlier cutoff and at or
    // before the new one. Flooring both timestamps makes both end bands possible.
    function fitsChange(before, after, at, timeline) {
        if (before)
            return after;
        return !after || timeline.some(t => t - at >= oldGap && t - at <= newGap);
    }
    if (!expands(previous, next) ||
        Object.keys(previous.removed).length !== Object.keys(next.removed).length)
        return false;
    for (const [series, prior] of Object.entries(previous.removed)) {
        const current = next.removed[series];
        if (prior ? !current || !expands(prior, current) : current !== null)
            return false;
    }
    return previous.examples.every((before, i) => {
        const after = next.examples[i];
        // The borrowed bands are checked against the next real round in hasCounts.
        return gameId(before) === gameId(after) && before.round === after.round &&
            before.from === after.from && before.at === after.at && before.date === after.date &&
            before.b.length === after.b.length && before.b.every((t, j) => t === after.b[j]) &&
            fitsChange(before.hit, after.hit, after.at, after.b) &&
            fitsChange(before.mixedHit, after.mixedHit, after.at, after.mixed);
    });
}
function hasCounts(d, examples, gap) {
    if (!d || ![d.n, d.hit, d.pairs, d.eligible, d.raw, d.anchors, d.singletons].every(count) ||
        d.n < 2 || d.n !== examples.length || d.anchors !== d.n + d.singletons ||
        d.anchors > d.eligible || d.raw < d.hit || d.raw - d.hit > d.singletons ||
        !Array.isArray(d.games) || !d.games.length)
        return false;
    const groups = new Map();
    for (const r of examples) {
        const id = gameId(r);
        if (!groups.has(id))
            groups.set(id, []);
        groups.get(id).push(r);
    }
    let hits = 0, pairs = 0, estimated = 0;
    let numerator = 0n, denominator = 1n;
    for (const g of d.games) {
        if (!g || ![g.series, g.number, g.count, g.hit, g.pairs, g.rotation].every(count))
            return false;
        const id = gameId(g);
        const rows = groups.get(id);
        if (!rows || rows.length !== g.count || g.count < 2 ||
            rows.filter(r => r.hit).length !== g.hit ||
            rows.filter(r => r.mixedHit).length !== g.rotation)
            return false;
        // Omissions reuse the same whole games, with their checked pair totals.
        if (gap !== undefined && !feasible(rows, gap, g.pairs))
            return false;
        groups.delete(id);
        const possible = g.count * (g.count - 1);
        if (g.pairs < g.rotation || g.pairs > possible - (g.count - g.rotation) ||
            !rounded(g.mixed, g.pairs * 100 / possible))
            return false;
        const divisor = BigInt(g.count - 1);
        numerator = numerator * divisor + BigInt(g.pairs) * denominator;
        denominator *= divisor;
        estimated += g.pairs / (g.count - 1);
        hits += g.hit;
        pairs += possible;
        for (let i = 0; i < rows.length; i++) {
            const r = rows[i], next = rows[(i + 1) % rows.length];
            if (r.date !== rows[0].date || (i > 0 && rows[i - 1].round >= r.round) || r.from !== next.round ||
                r.mixed.length !== next.b.length || r.mixed.some((t, j) => t !== next.b[j]))
                return false;
        }
    }
    const diff = BigInt(hits) * denominator - numerator;
    return !groups.size && d.hit === hits && d.pairs === pairs &&
        d.sign === (diff > 0n ? 1 : diff < 0n ? -1 : 0) &&
        rounded(d.observed, hits * 100 / d.n) && rounded(d.mixed, estimated * 100 / d.n) &&
        rounded(d.difference, (hits - estimated) * 100 / d.n);
}
function validOmissions(d) {
    const labels = Object.keys(d.removed);
    if (!d.games.every(g => Object.hasOwn(d.removed, g.series)) ||
        !labels.every((label, i) => +label === i + 1))
        return false;
    let eligible = 0, anchors = 0, raw = 0;
    let complete = true;
    for (const label of labels) {
        const remaining = d.examples.filter(r => r.series !== +label);
        const sub = d.removed[label];
        if (!remaining.length) {
            if (sub !== null)
                return false;
            complete = false;
            continue;
        }
        if (!sub || !hasCounts(sub, remaining) || !Array.isArray(sub.examples) || sub.examples.length ||
            sub.eligible >= d.eligible || sub.anchors > d.anchors || sub.singletons > d.singletons ||
            sub.raw > d.raw || d.anchors - sub.anchors > d.eligible - sub.eligible ||
            d.raw - sub.raw > d.anchors - sub.anchors ||
            !sub.games.every(g => d.games.some(original => gameId(g) === gameId(original) &&
                g.pairs === original.pairs)))
            return false;
        eligible += d.eligible - sub.eligible;
        anchors += d.anchors - sub.anchors;
        raw += d.raw - sub.raw;
    }
    if (complete && (eligible !== d.eligible || anchors !== d.anchors || raw !== d.raw))
        return false;
    const consistent = new Set(d.games.map(g => g.series)).size >= 3 && d.n >= 20 &&
        d.sign !== 0 && Object.values(d.removed).every(sub => sub?.sign === d.sign);
    return d.consistent === consistent;
}
function usableStudy(c) {
    if (!c ||
        ![c.team, c.map, c.side, c.circuit, c.patch, c.event].every(label) ||
        !dateRange(c.dates) || ![c.a, c.b].every((v) => Array.isArray(v) && v.length === 2 && v.every(label)) ||
        typeof c.example !== 'boolean' ||
        typeof c.faced !== 'boolean' ||
        (c.rosters !== undefined && (!count(c.rosters) || c.rosters < 1)) ||
        !c.versions || typeof c.versions !== 'object' || Array.isArray(c.versions))
        return false;
    const windows = ['1', '2', '3', '5'];
    return windows.every((key, i) => {
        const d = c.versions[key];
        if (!d ||
            (d.consistent !== undefined && typeof d.consistent !== 'boolean') ||
            !d.removed || typeof d.removed !== 'object' || Array.isArray(d.removed) ||
            !Array.isArray(d.examples) || d.examples.length !== d.n)
            return false;
        return (d.examples.every((v) => v &&
            typeof v.hit === 'boolean' &&
            typeof v.mixedHit === 'boolean' &&
            calendarDate(v.date) && v.date >= c.dates[0] && v.date <= c.dates[1] &&
            [v.series, v.number, v.round, v.at, v.from].every(count) &&
            v.at < 10 && v.from !== v.round &&
            Array.isArray(v.b) &&
            v.b.every((t, j) => count(t) && t < 15 && (!j || v.b[j - 1] <= t)) &&
            Array.isArray(v.mixed) &&
            v.mixed.every((t) => count(t) && t < 15)) && hasCounts(d, d.examples, Number(key)) && validOmissions(d) &&
            (i === 0 || sameStudy(c.versions[windows[i - 1]], d, Number(windows[i - 1]), Number(key))));
    });
}
async function boot() {
    try {
        const r = await fetch('/cases', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
        if (!r.ok)
            return showRecovery();
        const d = await r.json();
        if (d?.kind !== 'practice' && d?.kind !== 'historical')
            return showRecovery();
        if (d.kind === 'historical' && !counts(d.report))
            return showRecovery();
        if (!Array.isArray(d.cards) || !d.cards.length || !d.cards.every(usableStudy))
            return showRecovery();
        historyMode = d.kind === 'historical';
        cards = d.cards;
        report = d.report ?? {};
        const param = Number(new URLSearchParams(location.search).get('case'));
        ix = Number.isInteger(param) && param >= 0 && param < cards.length ? param : 0;
        const g = new URLSearchParams(location.search).get('gap');
        if (g && ['1', '2', '3', '5'].includes(g))
            gap = g;
        const omit = new URLSearchParams(location.search).get('drop');
        // Practice links can retain an enabled series omission. Keep historical URL scope unchanged.
        const available = cards[ix].versions[gap].removed;
        if (!historyMode &&
            omit &&
            /^[1-9][0-9]*$/.test(omit) &&
            Object.hasOwn(available, omit) &&
            available[omit]) {
            dropped = omit;
        }
        render();
    }
    catch {
        showRecovery();
    }
}
function saveRoute() {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    if (ix)
        u.searchParams.set('case', String(ix));
    if (gap !== '2')
        u.searchParams.set('gap', gap);
    if (!historyMode && dropped)
        u.searchParams.set('drop', dropped);
    history.replaceState({}, '', u);
}
let verifying = false;
async function refreshPermission() {
    if (!historyMode || verifying)
        return;
    verifying = true;
    try {
        const r = await fetch('/status', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
        if (!r.ok || (await r.json()).kind !== 'historical') {
            cards = [];
            historyMode = false;
            announce('');
            root.replaceChildren();
            location.reload();
        }
    }
    catch {
        announce('');
        root.innerHTML = '<p role="alert">Offline. <a href="">Reload to check study access.</a></p>';
        cards = [];
        historyMode = false;
    }
    finally {
        verifying = false;
    }
}
window.addEventListener('pageshow', () => {
    if (historyMode)
        void refreshPermission();
});
document.addEventListener('visibilitychange', () => {
    if (!document.hidden)
        void refreshPermission();
});
window.setInterval(() => {
    if (historyMode)
        void refreshPermission();
}, 15000);
let gap = '2', dropped = '', shuffled = false, selected = 0, kind = 'All', chosen = new Set();
function mayDiscard(trigger, previous) {
    if (!chosen.size || confirm('Discard the current review queue? Cancel to keep it and print first.'))
        return true;
    if (trigger instanceof HTMLSelectElement && previous !== undefined)
        trigger.value = previous;
    trigger.focus({ preventScroll: true });
    return false;
}
function showViewer() {
    const viewer = el('.viewer');
    if (!viewer)
        return;
    viewer.focus({ preventScroll: true });
    viewer.scrollIntoView({ block: viewer.offsetHeight > innerHeight ? 'start' : 'center' });
}
function selectCase(next) {
    ix = next;
    dropped = '';
    selected = 0;
    shuffled = false;
    kind = 'All';
    chosen.clear();
    saveRoute();
}
function word(t) {
    return esc(t.replaceAll('-', ' '));
}
function identity(r) {
    return `S${r.series} · G${r.number} · R${r.round}`;
}
function render() {
    const c = cards[ix], base = c.versions[gap], data = base.removed[dropped] || base;
    const indexed = base.examples
        .map((r, i) => ({ r, i }))
        .filter(({ r }) => String(r.series) !== dropped);
    const list = indexed.filter(({ r }) => kind === 'All' || (kind === 'Followed') === r.hit);
    if (!list.some(({ i }) => i === selected))
        selected = list[0]?.i ?? -1;
    const ex = base.examples[selected];
    // The exact sign survives rounding. A sub-tenth gap still has a direction.
    const direction = data.sign === 0 ? 'No difference' : data.sign > 0 ? 'More often together' : 'Less often together';
    const gapLabel = (unit) => data.difference === 0 && data.sign !== 0
        ? '&lt;0.1 ' + unit + (data.sign > 0 ? ' higher' : ' lower')
        : (data.sign > 0 ? '+' : '') + data.difference.toFixed(1) + ' ' + unit;
    const other = cards.findIndex((t) => t.circuit === c.circuit && t.versions[gap].hit > 0 && t.versions[gap].hit < t.versions[gap].n);
    const queued = indexed.filter(({ i }) => chosen.has(i));
    const strip = (label, times, cls) => {
        // Multiple uses can occupy the same one-second band. Never hide their multiplicity.
        const bands = new Map();
        for (const time of times)
            bands.set(time, (bands.get(time) ?? 0) + 1);
        const marks = Array.from(bands, ([time, count]) => `<b style="left:${time * 100 / 15}%" title="${count} at second ${time}" aria-hidden="true">${count > 1 ? count : ''}</b>`).join('');
        const detail = times.map((t) => t + 's').join(' · ');
        return `<div class="strip ${cls}"><span>${label}</span><div class="ruler">${marks || '<em>No matching use in first 15 seconds</em>'}</div><strong>${detail || '—'}</strong></div>`;
    };
    const question = (r) => r.hit
        ? `What changed before ${word(c.b[1])} followed the opening?`
        : r.b.length
            ? `Why did ${word(c.b[1])} fall outside the chosen window?`
            : `What happened instead of ${word(c.b[1])} in the first 15 seconds?`;
    const title = `${esc(c.team)} · ${esc(c.map)} · ${esc(c.side)}`;
    const roster = c.rosters === undefined
        ? 'Roster count unavailable'
        : `${c.rosters} roster${c.rosters === 1 ? '' : 's'}`;
    const context = [c.circuit, c.event, c.patch, c.dates.join(' to ')];
    const notes = [];
    if (dropped) {
        context.unshift('Full original sample');
        context.push(roster);
        notes.push('Results exclude S' + dropped);
    }
    else if (historyMode)
        notes.push(roster);
    if (historyMode) {
        notes.push(c.faced ? 'Faced Cloud9 in this archive' : 'Circuit comparison');
        if (c.example)
            notes.push('Contrast case');
    }
    root.innerHTML = `<header><div class="brand"><img src="/mark.svg" alt="">Second Bell</div>${notice()}<button id="reset">Reset study</button><button id="toViewer" class="jump">Round viewer ↓</button></header>
 <div class="toolbar" aria-label="Study setup" role="group">
 <label><small>Recorded setup</small><select id="study" aria-describedby="selected-setup">${cards.map((t, i) => option(i, [t.circuit, t.team, t.map, t.side, t.patch, t.a[1], t.b[1]].join(' / '), ix)).join('')}</select></label>
 <label><small>Gap after first use</small><select id="gap">${[1, 2, 3, 5].map((n) => option(String(n), n + ' second' + (n > 1 ? 's' : ''), gap)).join('')}</select></label>
 <label><small>Remove a series</small><select id="drop">${option('', 'Keep all', dropped)}${Object.keys(base.removed)
        .map((n) => base.removed[n]
        ? option(n, 'Without S' + n, dropped)
        : `<option disabled>Only series S${n}</option>`)
        .join('')}</select></label></div>
 <div id="selected-setup" class="setup-detail screen-only">${esc([c.circuit, c.team, c.map, c.side, c.patch, c.a[1], c.b[1]].join(' / '))}</div>
 <div class="lead"><div><div class="eyebrow">${esc(context.join(' / '))}</div>
 <h1>${title}</h1><p>Does <b>${word(c.b[1])}</b> follow <b>${word(c.a[1])}</b> within ${gap}s more often than the clock alone suggests?</p>${notes.length ? `<small>${esc(notes.join(' · '))}</small>` : ''}</div>
 <div class="editor-art screen-only" aria-hidden="true"></div>
 <div class="score"><small>Actual minus mixed</small><strong>${gapLabel('pp')}</strong>${direction}</div></div>
 <div class="layout"><div class="panel"><section class="compare">
 ${[
        ['Actual rounds', data.observed, data.hit + ' of ' + data.n + ' followed in time'],
        ['Mixed rounds', data.mixed, data.pairs + ' cross-round pairs'],
    ]
        .map(([l, p, n]) => `<div class="measure"><span>${l}</span><b>${p}%</b><div class="bar"><i style="width:${p}%"></i></div><small>${n}</small></div>`)
        .join('')}
 <p class="muted">${!dropped && data.consistent ? 'Direction held after excluding each series.' : 'Descriptive only. Limited or variable evidence.'} Mixed pairs use the same game and side, pairing the first use with a different round’s timeline. No claim about intent.</p></section>
 <section class="viewer" tabindex="-1" aria-label="Selected round">
 <div class="row"><div><span class="eyebrow">Round viewer</span><h2>${ex ? identity(ex) : 'No matching rounds'}</h2></div><button class="push" id="shuffle" aria-pressed="${shuffled}">${shuffled ? 'Restore real timing' : 'Shuffle rounds'}</button></div>
 ${ex
        ? `<p class="muted">${esc(ex.date)} · ${shuffled ? 'Second timeline borrowed from R' + ex.from : 'Both timelines from the same round'}</p>
 <div class="timing"><div class="scale">${[0, 3, 6, 9, 12, 15].map((x) => `<span style="left:${x * 100 / 15}%">${x}s</span>`).join('')}</div>
 ${strip(word(c.a[0]), [ex.at], 'a') + strip(word(c.b[0]), shuffled ? ex.mixed : ex.b, 'b')}</div>
 <div class="row"><b class="status">${(shuffled ? ex.mixedHit : ex.hit) ? 'Followed within ' + gap + 's' : 'No follow-up within ' + gap + 's'}</b>
 <button class="primary push" id="add" ${shuffled ? 'disabled' : ''}>${chosen.has(selected) ? 'Remove from queue' : 'Add to queue'}</button></div>
 <p class="muted">One-second bands from the end of freeze time. Scored at full precision. ${shuffled ? '<b>Queue locked.</b> Restore real timing to add a round. This preview borrows one strip. The mixed rate uses every eligible pairing.' : ''}</p>`
        : ''}
 </section>
 <details class="evidence"><summary>Coverage and per-game evidence</summary>
 <p>${data.eligible} rounds with both characters. ${data.eligible - data.anchors} without the first use in the first 10 seconds. ${data.singletons} isolated anchors excluded. Raw rate ${data.raw}/${data.anchors}. Only rounds with an early first use can start a comparison.</p>
 <table><thead><tr><th>Series / game</th><th>Actual</th><th>Mixed</th></tr></thead><tbody>${data.games.map((k) => `<tr><td>S${k.series} / G${k.number}</td><td>${k.hit}/${k.count}</td><td>${k.mixed}%</td></tr>`).join('')}</tbody></table></details>
 </div>
 <aside class="panel list"><div class="row"><h2>Round index</h2><small class="push">${list.length} rounds</small></div>
 <div class="filters">${['All', 'Followed', 'Exceptions'].map((k, i) => `<button id="filter${i}" data-filter="${k}" ${(i === 1 && !data.hit) || (i === 2 && data.hit === data.n) ? 'disabled' : ''} aria-pressed="${kind === k}">${k}</button>`).join('')}</div>
 ${!data.hit || data.hit === data.n ? `<small>${!data.hit ? 'No follow-up fits this gap.' : 'Every comparable round has a follow-up.'} Try another gap or study to see both outcomes.</small>` : ''}
 <div class="rounds">${list.map(({ r, i }) => `<button class="tab" id="r${i}" data-round="${i}" aria-pressed="${i === selected}"><span>${chosen.has(i) ? '✓ ' : ''}${identity(r)}</span><span>${r.hit ? 'Followed' : 'Exception'}</span></button>`).join('') || '<p>No rounds in this group.</p>'}</div>
 ${(data.hit === 0 || data.hit === data.n) && other >= 0 ? '<button id="contrast">Open a case with both outcomes</button>' : ''}
 </aside></div>
 <section class="queue"><div class="row"><h2>Review queue · ${queued.length} of ${data.n}</h2><button id="print" class="push" ${queued.length ? '' : 'disabled'}>Print review sheet</button></div>
 <p>On ${esc(c.map)}, what changes just before ${word(c.a[1])} in rounds with and without the follow-up?</p>
 ${queued.map(({ r, i }) => `<div class="row item" data-item="${i}"><b>${identity(r)}</b> ${esc(r.date)} · ${word(c.a[0])} ${r.at}s · ${word(c.b[0])} ${r.b.map((k) => k + 's').join(', ') || 'absent'} · ${r.hit ? 'followed' : 'exception'}<button class="push" data-remove="${i}" aria-label="Remove ${identity(r)}">Remove</button><span class="review-prompt">${question(r)}</span></div>`).join('') || '<small>Choose actual rounds above. Try one of each type.</small>'}
 <small class="screen-only">The queue is local to this page. Print before reloading.</small>
 <div class="print-only proof"><h3>What to check on film</h3>
 <p><b>${data.hit} of ${data.n} comparable rounds (${data.observed}%)</b> had ${word(c.b[1])} after ${word(c.a[1])} within ${gap}s. The first use must start before 10s. Simultaneous uses do not count. Of ${data.eligible} eligible rounds, ${data.eligible - data.anchors} lack an early first use. ${data.singletons} isolated starts were excluded.</p>
 <p>The control keeps the same game and side, pairing each first use with every other eligible round’s second timeline, including absences. The mixed rate was <b>${data.mixed}%</b> across ${data.pairs} different-round pairings, weighted equally per starting round. The gap was ${gapLabel('percentage points')}. Rates and differences round separately. Timing alone does not prove intent.</p>
 <p>${dropped ? 'Series S' + esc(dropped) + ' removed. ' : ''}S = series in this study, G = game, R = round. Times count from freeze end and round down to the start of each one-second band. The test uses full precision. Absent means no use in the first 15 seconds.</p>
 <h3>Review notes</h3><div class="ruled"></div></div></section>
 ${method('The first use in [0, 10) seconds is the anchor. Any strictly later matching teammate use within the chosen gap counts once. For each anchor, the mixed rate checks every other anchor round in the same game on the same side, then averages equally over anchors. pp means percentage points. Rates and differences round separately. ' +
        (historyMode
            ? 'Within each circuit, cases are chosen by usable anchor count. Opponents that faced Cloud9 in the archive appear first.' +
                (cards.some(card => card.example) ? ' A contrast case illustrates hits and misses.' : '')
            : 'When a gap has both outcomes, queue a followed round and an exception to compare them.'))}`;
}
onStudy('change', (e) => {
    const t = e.target;
    const previous = t.id === 'study' ? String(ix) : t.id === 'gap' ? gap : dropped;
    if (t.value === previous || !mayDiscard(t, previous))
        return;
    if (t.id === 'study')
        selectCase(+t.value);
    if (t.id === 'gap') {
        gap = t.value;
        kind = 'All';
        shuffled = false;
        chosen.clear();
        saveRoute();
    }
    if (t.id === 'drop') {
        dropped = t.value;
        saveRoute();
        kind = 'All';
        chosen.clear();
        shuffled = false;
    }
    redraw(t);
    announce(`Study updated. ${el('.score')?.innerText}. Queue empty.`);
});
onStudy('click', (e) => {
    const t = e.target.closest('button');
    if (!t)
        return;
    const d = t.dataset;
    if (t.id === 'print') {
        window.print();
        return;
    }
    if (t.id === 'toViewer') {
        showViewer();
        return;
    }
    if ((t.id === 'reset' || t.id === 'contrast') && !mayDiscard(t))
        return;
    if (t.id === 'reset') {
        gap = '2';
        selectCase(0);
    }
    if (t.id === 'contrast') {
        const next = cards.findIndex((c) => c.circuit === cards[ix].circuit &&
            c.versions[gap].hit > 0 &&
            c.versions[gap].hit < c.versions[gap].n);
        if (next >= 0)
            selectCase(next);
    }
    if (t.id === 'shuffle')
        shuffled = !shuffled;
    if (d.filter) {
        kind = d.filter;
        shuffled = false;
    }
    if (d.round !== undefined) {
        selected = Number(d.round);
        shuffled = false;
    }
    if (t.id === 'add') {
        if (chosen.has(selected))
            chosen.delete(selected);
        else
            chosen.add(selected);
    }
    const removalIndex = d.remove === undefined
        ? -1
        : Array.from(root.querySelectorAll('[data-remove]')).indexOf(t);
    if (d.remove !== undefined)
        chosen.delete(+d.remove);
    const pos = el('.rounds')?.scrollTop || 0;
    redraw(t);
    if (t.id === 'shuffle') {
        el('.strip.b')?.classList.add('exchanged');
        announce(`${el('.viewer .muted')?.textContent}. ${el('.status')?.textContent}. ${shuffled ? 'Queue locked until real timing is restored.' : 'Queue unlocked.'}`);
    }
    else if (t.id === 'add' || removalIndex >= 0) {
        const added = t.id === 'add' && chosen.has(selected);
        if (added)
            el(`[data-item="${selected}"]`)?.classList.add('added');
        announce(`${added ? 'Added to' : 'Removed from'} review queue. ${chosen.size} selected.`);
    }
    else if (d.filter || d.round !== undefined) {
        announce(`${el('.viewer h2')?.innerText}. ${el('.status')?.innerText ?? 'No matching rounds.'}`);
    }
    else if (t.id === 'reset' || t.id === 'contrast') {
        if (t.id === 'contrast')
            showViewer();
        announce(`${el('h1')?.innerText}. Queue empty.`);
    }
    if (removalIndex >= 0) {
        const remaining = root.querySelectorAll('[data-remove]');
        const next = remaining[Math.min(removalIndex, remaining.length - 1)] ?? el('.queue h2');
        if (next) {
            if (!remaining.length)
                next.tabIndex = -1;
            next.focus();
        }
    }
    if (d.round !== undefined || t.id === 'add' || t.id === 'shuffle')
        el('.rounds').scrollTop = pos;
    if (d.round !== undefined && matchMedia('(max-width: 925px)').matches)
        showViewer();
});
void boot();
