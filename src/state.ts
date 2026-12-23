import type { Group, Tell } from './model.js'
import { sortedTells } from './model.js'

export type QueueItem = {
  key: string
  team: string
  map: string
  tell: string
  sid: string
  number: number
  round: number
  date: string
  opp: string
  site: string
  hit: boolean
}

export type State = {
  team: { team: string; circuit: string } | null
  map: string | null
  minGrade: 'watch' | 'likely' | 'proven'
  kind: 'all' | 'when' | 'where'
  selected: number | null
  queue: Record<string, QueueItem>
}

const grades = new Set<State['minGrade']>(['watch', 'likely', 'proven'])
const kinds = new Set<State['kind']>(['all', 'when', 'where'])

export function parseHash(text: string): State {
  const params = new URLSearchParams(text.startsWith('#') ? text.slice(1) : text)
  const team = params.get('team')
  const circuit = params.get('circuit')
  const map = params.get('map')
  const tell = params.get('tell')
  const grade = params.get('grade')
  const kind = params.get('kind') as State['kind'] | null
  const index = tell !== null && /^(0|[1-9]\d*)$/.test(tell) ? Number(tell) : NaN

  return {
    team: team?.trim() && circuit?.trim() ? { team, circuit } : null,
    map: map?.trim() || null,
    minGrade: grade && grades.has(grade as State['minGrade']) ? grade as State['minGrade'] : 'likely',
    kind: kind && kinds.has(kind) ? kind : 'all',
    selected: Number.isSafeInteger(index) ? index : null,
    queue: {},
  }
}

export function writeHash(state: State): string {
  const params = new URLSearchParams()
  if (state.team) {
    params.set('team', state.team.team)
    params.set('circuit', state.team.circuit)
  }
  if (state.map) params.set('map', state.map)
  if (state.selected !== null) params.set('tell', String(state.selected))
  params.set('grade', state.minGrade)
  params.set('kind', state.kind)
  return `#${params.toString()}`
}

export function visibleTells(group: Group, state: Pick<State, 'minGrade' | 'kind'>): Tell[] {
  return sortedTells(group, state.minGrade).filter((tell) =>
    state.kind === 'all' || (state.kind === 'when' ? tell.kind !== 'zone' : tell.kind === 'zone'),
  )
}

export function hiddenByKind(group: Group, state: Pick<State, 'minGrade' | 'kind'>): number {
  return state.kind === 'all'
    ? 0
    : visibleTells(group, { ...state, kind: 'all' }).length - visibleTells(group, state).length
}