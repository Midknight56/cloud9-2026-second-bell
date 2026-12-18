import { stripPercent, title, type Example, type Group, type Tell } from './model.js'

export type SiteCentre = { letter: string; nx: number; ny: number }

export function siteBars(group: Group, tell: Tell) {
  return Object.entries(group.siteSplit)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([site, usualN]) => {
      const withN = tell.rows.filter((row) => row.site === site).length
      return {
        site,
        usual: group.rounds ? usualN / group.rounds : 0,
        usualN,
        withSignal: tell.rounds ? withN / tell.rounds : 0,
        withN,
        isTell: site === tell.site,
      }
    })
}

export function stripMarkers(example: Example, tell: Tell) {
  return example.uses.map((use, index) => ({
    label: `${title(use.agent)}'s ${title(use.ability)}`,
    left: stripPercent(use.ms),
    row: index % 3,
    signal: use.agent === tell.agent && use.ability === tell.ability,
  }))
}

export function nearestSite(point: [number, number], centres: SiteCentre[]): string {
  if (!centres.length) return ''
  return centres.reduce((nearest, centre) => {
    const distance = (point[0] - centre.nx) ** 2 + (point[1] - centre.ny) ** 2
    const nearestDistance = (point[0] - nearest.nx) ** 2 + (point[1] - nearest.ny) ** 2
    return distance < nearestDistance ? centre : nearest
  }).letter
}

export function zoneRect(zone: [number, number]) {
  const [gx, gy] = zone
  return { x: gy * 160, y: (2 - gx) * 160, w: 160, h: 160 }
}

export function plantColour(letter: string): string {
  return ({ A: '#64e5e3', B: '#ffc480', C: '#ff8fa3' } as Record<string, string>)[letter] ?? '#64e5e3'
}