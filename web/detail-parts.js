import { stripPercent, title } from './model.js';
export function siteBars(group, tell) {
    return Object.entries(group.siteSplit)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([site, usualN]) => {
        const withN = tell.rows.filter((row) => row.site === site).length;
        return {
            site,
            usual: group.rounds ? usualN / group.rounds : 0,
            usualN,
            withSignal: tell.rounds ? withN / tell.rounds : 0,
            withN,
            isTell: site === tell.site,
        };
    });
}
/** "Sova's Owl Drone at 4.2 s": the same words under the strip and in its spoken labels. */
function useText(use) {
    const seconds = (use.ms / 1000).toFixed(1).replace(/\.0$/, '');
    return `${title(use.agent)}'s ${title(use.ability)} at ${seconds} s`;
}
export function stripMarkers(example, tell) {
    return example.uses.map((use, index) => ({
        label: useText(use),
        left: stripPercent(use.ms),
        row: index % 3,
        signal: use.agent === tell.agent && use.ability === tell.ability,
    }));
}
export function legendItems(example, tell) {
    return example.uses
        .map((use, index) => ({ use, index }))
        .sort((a, b) => a.use.ms - b.use.ms || a.index - b.index)
        .map(({ use }, index) => {
        const n = index + 1;
        return {
            n,
            text: `${n}. ${useText(use)}`,
            signal: use.agent === tell.agent && use.ability === tell.ability,
        };
    });
}
const labelRings = [30, 44, 58, 72];
const labelDirections = [
    [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
];
export function placeLabels(centres, dots, size) {
    const radius = 13;
    const min = 14 + radius;
    const max = size - 14 - radius;
    const placed = [];
    for (const centre of centres) {
        const towardX = size / 2 - centre.x;
        const towardY = size / 2 - centre.y;
        const directions = [...labelDirections].sort((a, b) => {
            const score = ([x, y]) => (x * towardX + y * towardY) / Math.hypot(x, y);
            return score(b) - score(a);
        });
        let firstInBounds;
        let position;
        for (const ring of labelRings) {
            for (const [dx, dy] of directions) {
                const candidate = { x: centre.x + dx * ring, y: centre.y + dy * ring };
                if (candidate.x < min || candidate.x > max || candidate.y < min || candidate.y > max)
                    continue;
                firstInBounds ??= candidate;
                const clearOfDots = dots.every((dot) => {
                    const dx = Math.max(candidate.x - radius - dot.x, 0, dot.x - (candidate.x + radius));
                    const dy = Math.max(candidate.y - radius - dot.y, 0, dot.y - (candidate.y + radius));
                    return Math.hypot(dot.x - candidate.x, dot.y - candidate.y) >= radius + 0.6 + (dot.r ?? 2.4) && dx ** 2 + dy ** 2 >= (dot.r ?? 2.4) ** 2;
                });
                const clearOfLabels = placed.every((label) => Math.abs(label.labelX - candidate.x) >= radius * 2 || Math.abs(label.labelY - candidate.y) >= radius * 2);
                if (clearOfDots && clearOfLabels) {
                    position = candidate;
                    break;
                }
            }
            if (position)
                break;
        }
        position ??= firstInBounds ?? {
            x: Math.max(min, Math.min(max, centre.x)),
            y: Math.max(min, Math.min(max, centre.y)),
        };
        placed.push({ ...centre, labelX: position.x, labelY: position.y });
    }
    return placed;
}
export function nearestSite(point, centres) {
    if (!centres.length)
        return '';
    return centres.reduce((nearest, centre) => {
        const distance = (point[0] - centre.nx) ** 2 + (point[1] - centre.ny) ** 2;
        const nearestDistance = (point[0] - nearest.nx) ** 2 + (point[1] - nearest.ny) ** 2;
        return distance < nearestDistance ? centre : nearest;
    }).letter;
}
export function zoneRect(zone) {
    const [gx, gy] = zone;
    return { x: gy * 160, y: (2 - gx) * 160, w: 160, h: 160 };
}
export function plantColour(letter) {
    return { A: '#64e5e3', B: '#ffc480', C: '#ff8fa3' }[letter] ?? '#64e5e3';
}
