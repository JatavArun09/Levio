import test from 'node:test'
import assert from 'node:assert/strict'

function storage() {
  const entries = new Map()
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key),
  }
}
globalThis.sessionStorage = storage()
globalThis.localStorage = storage()
const api = await import('../src/api/client.ts')

test('a first-time visitor does not spend an authentication attempt', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected request') })
  assert.equal(await api.meRequest(), null)
  assert.equal(fetch.mock.callCount(), 0)
})

test('concurrent requests rotate the refresh cookie once and retry with the new token', async t => {
  api.setAccessToken('old')
  let rotations = 0
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    if (path === '/api/Auth/refresh-token') {
      rotations++
      return Response.json({ accessToken: 'fresh' })
    }
    return init.headers.get('Authorization') === 'Bearer fresh'
      ? Response.json({ success: true, data: [1] }) : new Response(null, { status: 401 })
  })
  const results = await Promise.all([api.getData('/a'), api.getData('/b')])
  assert.equal(rotations, 1)
  assert.deepEqual(results.map(result => result.data), [[1], [1]])
})

test('field errors are flattened and unexpected server details stay private', async t => {
  t.mock.method(globalThis, 'fetch', async path => path === '/invalid'
    ? Response.json({ errors: { reason: ['Explain the request.'] } }, { status: 400 })
    : Response.json({ message: 'internal detail' }, { status: 500, headers: { 'X-Request-Id': 'trace123' } }))
  await assert.rejects(api.getData('/invalid'), err => err.status === 400 && err.errors[0] === 'Explain the request.')
  await assert.rejects(api.getData('/server'), err => err.message.includes('trace123') && !err.message.includes('internal detail'))
})

test('empty delete succeeds but malformed success responses and network failures are surfaced', async t => {
  t.mock.method(globalThis, 'fetch', async path => {
    if (path === '/offline') throw new TypeError('network failure')
    return path === '/delete' ? new Response(null, { status: 204 }) : new Response('<html>')
  })
  await api.deleteData('/delete')
  await assert.rejects(api.postData('/broken', {}), /Unexpected server response/)
  await assert.rejects(api.putData('/offline', {}), /whether the change was saved/)
})
