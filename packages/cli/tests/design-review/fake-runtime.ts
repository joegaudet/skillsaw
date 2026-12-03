// A fake claude.ai runtime for the browser tests: `window.claude.use` gives `user` and `db`.
// One Node-side store backs all pages. It enforces the db rules of the design review for each
// identity, so a test that a reviewer cannot see another reviewer's answers is a real test:
//   ""                 read view,  write admin
//   "responses"        read admin, write owner
//   "responses/{self}" read and write by that reviewer
import type { BrowserContext } from 'playwright'

export interface FakeUser {
  id: string
  name: string
  isOwner: boolean
}

export type Store = Map<string, Record<string, unknown>>

type Op = { op: 'get' | 'set' | 'list'; path: string; data?: Record<string, unknown> }

const canRead = (u: FakeUser, path: string) =>
  !path.startsWith('responses/') || u.isOwner || path === `responses/${u.id}`
const canWrite = (u: FakeUser, path: string) =>
  path.startsWith('responses/') ? path === `responses/${u.id}` || u.isOwner : u.isOwner

function serve(store: Store, u: FakeUser, { op, path, data }: Op): unknown {
  if (op === 'list') {
    return [...store.entries()]
      .filter(
        ([p]) =>
          p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes('/') && canRead(u, p),
      )
      .map(([p, d]) => ({ id: p.split('/').pop(), data: d }))
  }
  if (op === 'get') return canRead(u, path) ? (store.get(path) ?? null) : null
  if (!canWrite(u, path)) throw new Error('invalid_argument')
  store.set(path, JSON.parse(JSON.stringify(data)))
  return null
}

// The page side. It polls the store for `onSnapshot`; that is good for a test.
const PAGE = (user: FakeUser, names: Record<string, string>) => `(() => {
  const USER = ${JSON.stringify(user)};
  const NAMES = ${JSON.stringify(names)};
  const call = (op, path, data) => window.__fakeDb({ op, path, data });
  const snap = (id, v) => ({ id, exists: v !== null, data: () => v === null ? undefined : v, metadata: { fromCache: false, hasPendingWrites: false } });
  const watch = (read, next) => {
    let last = '';
    const tick = async () => { const v = await read(); const s = JSON.stringify(v); if (s !== last) { last = s; next(v); } };
    tick();
    const t = setInterval(tick, 120);
    return () => clearInterval(t);
  };
  const doc = (path) => {
    const id = path.split('/').pop();
    return {
      id, path,
      get: async () => snap(id, await call('get', path)),
      set: (d) => call('set', path, d),
      onSnapshot: (next) => watch(() => call('get', path), (v) => next(snap(id, v))),
    };
  };
  const query = (path) => {
    const qs = (list) => ({ docs: list.map((x) => snap(x.id, x.data)), size: list.length, empty: !list.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] });
    return { path, doc: (id) => doc(path + '/' + id), get: async () => qs(await call('list', path)), onSnapshot: (next) => watch(() => call('list', path), (v) => next(qs(v))) };
  };
  const db = { doc, collection: query };
  const user = {
    me: async () => ({ id: USER.id, name: USER.name, isOwner: USER.isOwner, canEdit: USER.isOwner, email: null, avatarUrl: '', color: '#888' }),
    id: async () => USER.id,
    isOwner: async () => USER.isOwner,
    canEdit: async () => USER.isOwner,
    can: async () => true,
    profiles: async (ids) => Object.fromEntries([].concat(ids).map((id) => [id, { id, name: NAMES[id] || '' }])),
  };
  window.claude = { use: async (name) => (name === 'db' ? db : name === 'user' ? user : null) };
})();`

/** Installs the fake runtime for one identity in a browser context. */
export async function installFake(
  context: BrowserContext,
  store: Store,
  user: FakeUser,
  names: Record<string, string>,
): Promise<void> {
  await context.exposeBinding('__fakeDb', (_source, op: Op) => serve(store, user, op))
  await context.addInitScript(PAGE(user, names))
}
