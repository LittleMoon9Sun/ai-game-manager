import { fresh, byId, type Game } from './state'
import { amount } from './amount'
import { letters } from './events'
export function decode(text: string): Game {
  const data = JSON.parse(text)
  const invalid = () => {
    throw Error('存档格式不正确')
  }
  if (data.version !== 1) invalid()
  const state: Game = { ...fresh(), ...data }
  for (const key of ['bank', 'total', 'life'] as const) {
    const value = amount(data[key])
    if (!value.isFinite() || value.lt(0) || value.e > 1e6) invalid()
    state[key] = value
  }
  for (const [key, val] of Object.entries(fresh()))
    if (typeof val === 'number') {
      // 旧存档里没有的新字段，沿用默认值；写了就必须是合法数字
      const n = key in data ? data[key] : val
      if (!Number.isFinite(n) || n < 0 || n > Number.MAX_SAFE_INTEGER) invalid()
    }
  if (
    !Array.isArray(state.owned) ||
    state.owned.length !== 11 ||
    state.owned.some((n) => !Number.isInteger(n) || n < 0 || n > 1e6) ||
    state.depth > 64 ||
    state.next <= state.elapsed
  )
    invalid()
  for (const list of [state.unlocked, state.bought])
    if (
      !Array.isArray(list) ||
      list.some((id) => typeof id !== 'string' || !Object.hasOwn(byId, id)) ||
      new Set(list).size !== list.length
    )
      invalid()
  for (const [id, end] of Object.entries(state.active))
    if (
      !Object.hasOwn(letters, id) ||
      !Number.isFinite(end) ||
      end <= state.elapsed
    )
      invalid()
  for (const [list, max] of [
    [state.seen, 25],
    [state.awards, 20],
  ] as const)
    if (
      !Array.isArray(list) ||
      list.some((n) => !Number.isInteger(n) || n < 0 || n > max)
    )
      invalid()
  if (
    !state.seen.length || state.awards.includes(0) ||
    !Array.isArray(state.log) ||
    state.log.some((x) => typeof x !== 'string') ||
    !['', 'red', 'yellow'].includes(state.mail) ||
    !['中文', 'English', '科学记数'].includes(state.unit)
  )
    invalid()
  return state
}
export function connect() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('AI-Game-Manager', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('saves')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export class Saves {
  constructor(
    private db: IDBDatabase,
    private owner: string,
  ) {}
  private transaction<T>(
    action: (store: IDBObjectStore, finish: (value: T) => void) => void,
  ) {
    return new Promise<T>((resolve, reject) => {
      const tx = this.db.transaction('saves', 'readwrite')
      let result: T
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(tx.error ?? Error('存档不可用'))
      action(tx.objectStore('saves'), (value) => (result = value))
    })
  }
  claim(force = false) {
    return this.transaction<Game | null>((store, done) => {
      const lease = store.get('owner'),
        primary = store.get('current'),
        backup = store.get('backup')
      backup.onsuccess = () => {
        const now = Date.now()
        if (
          !force &&
          lease.result?.id !== this.owner &&
          lease.result?.until > now
        )
          return done(null)
        let state = fresh(Math.floor(Math.random() * 4294967296))
        if (primary.result || backup.result) {
          try {
            state = decode(primary.result)
          } catch {
            try {
              state = decode(backup.result)
              store.put(backup.result, 'current')
            } catch {
              store.transaction.abort()
              return
            }
          }
        }
        store.put({ id: this.owner, until: now + 15000 }, 'owner')
        done(state)
      }
    })
  }
  wipe() {
    return this.transaction<boolean>((store, done) => {
      store.clear()
      done(true)
    })
  }
  write(game: Game, release = false) {
    const data = JSON.stringify(game)
    return this.transaction<boolean>((store, done) => {
      const lease = store.get('owner'),
        previous = store.get('current')
      previous.onsuccess = () => {
        if (lease.result?.id !== this.owner) return done(false)
        if (previous.result) store.put(previous.result, 'backup')
        store.put(data, 'current')
        store.put(
          { id: this.owner, until: release ? 0 : Date.now() + 15000 },
          'owner',
        )
        done(true)
      }
    })
  }
}
