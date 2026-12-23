function compareText(a, b) {
    return a.localeCompare(b);
}
export function sortQueue(items) {
    return [...items].sort((a, b) => compareText(a.team, b.team) ||
        compareText(a.map, b.map) ||
        compareText(a.tell, b.tell) ||
        compareText(a.date, b.date) ||
        compareText(a.sid, b.sid) ||
        a.number - b.number ||
        a.round - b.round);
}
/** One queue entry per round and tell, so two tells can share a round. */
export function queuedKey(row, tell) {
    return `${row.sid}/${row.number}/${row.round}/${tell}`;
}
export function groupByTell(items) {
    const groups = new Map();
    for (const item of sortQueue(items)) {
        const key = JSON.stringify([item.tell, item.team, item.map]);
        const group = groups.get(key) ?? { tell: item.tell, team: item.team, map: item.map, items: [] };
        group.items.push(item);
        groups.set(key, group);
    }
    return [...groups.values()];
}
function isQueueItem(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return false;
    const item = value;
    return [item.key, item.team, item.map, item.tell, item.sid, item.date, item.opp, item.site]
        .every((field) => typeof field === 'string' && field.length > 0) &&
        Number.isSafeInteger(item.number) && Number.isSafeInteger(item.round) &&
        typeof item.hit === 'boolean';
}
export function queueFromJson(text) {
    try {
        const parsed = JSON.parse(text);
        return Array.isArray(parsed) ? parsed.filter(isQueueItem) : [];
    }
    catch {
        return [];
    }
}
export function questionsFor(items) {
    const questions = [];
    if (items.some((item) => !item.hit)) {
        questions.push('Why did the rounds that did not follow go to another site?');
    }
    if (items.some((item) => item.hit)) {
        questions.push('What do the rounds that followed have in common?');
    }
    return questions;
}
