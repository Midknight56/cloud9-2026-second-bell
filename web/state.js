import { sortedTells } from './model.js';
const grades = new Set(['watch', 'likely', 'proven']);
const kinds = new Set(['all', 'when', 'where']);
export function parseHash(text) {
    const params = new URLSearchParams(text.startsWith('#') ? text.slice(1) : text);
    const team = params.get('team');
    const circuit = params.get('circuit');
    const map = params.get('map');
    const tell = params.get('tell');
    const grade = params.get('grade');
    const kind = params.get('kind');
    const index = tell !== null && /^(0|[1-9]\d*)$/.test(tell) ? Number(tell) : NaN;
    return {
        team: team?.trim() && circuit?.trim() ? { team, circuit } : null,
        map: map?.trim() || null,
        minGrade: grade && grades.has(grade) ? grade : 'likely',
        kind: kind && kinds.has(kind) ? kind : 'all',
        selected: Number.isSafeInteger(index) ? index : null,
        queue: {},
    };
}
export function writeHash(state) {
    const params = new URLSearchParams();
    if (state.team) {
        params.set('team', state.team.team);
        params.set('circuit', state.team.circuit);
    }
    if (state.map)
        params.set('map', state.map);
    if (state.selected !== null)
        params.set('tell', String(state.selected));
    params.set('grade', state.minGrade);
    params.set('kind', state.kind);
    return `#${params.toString()}`;
}
export function visibleTells(group, state) {
    return sortedTells(group, state.minGrade).filter((tell) => state.kind === 'all' || (state.kind === 'when' ? tell.kind !== 'zone' : tell.kind === 'zone'));
}
export function hiddenByKind(group, state) {
    return state.kind === 'all'
        ? 0
        : visibleTells(group, { ...state, kind: 'all' }).length - visibleTells(group, state).length;
}
