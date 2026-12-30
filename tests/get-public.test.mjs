/* Does the `get` for servers stay outside, and does it always come to an end?      npm test
   No request leaves this machine: the DNS is played, and a small server here gives the bad answers. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { isPublic, makeGet } from '../src/get-public.js'
import { readWave, LIMITS } from '../src/dashwave.js'

test('it knows which addresses are public', () => {
  for (const address of ['1.1.1.1', '8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.0.1', '2606:4700::1111'])
    assert.ok(isPublic(address), address)
  for (const address of [
    ...['0.0.0.0', '10.0.0.1', '100.64.0.1', '127.0.0.1', '127.255.255.255', '169.254.169.254', '172.16.0.1'],
    ...['172.31.255.255', '192.168.1.1', '192.175.48.1', '168.63.129.16', '198.18.0.1', '203.0.113.7', '224.0.0.1', '255.255.255.255'],
    ...['::', '::1', '::ffff:127.0.0.1', '::ffff:8.8.8.8', '64:ff9b::7f00:1', 'fc00::1', 'fe80::1', 'ff02::1'],
    ...['2001:db8::1', '2002:7f00:1::', '2001::1', '2620:4f:8000::1', 'localhost', ''],
  ])
    assert.ok(!isPublic(address), address)
})

test('a name that leads inside is refused before anything is sent', async () => {
  for (const addresses of [['127.0.0.1'], ['169.254.169.254'], ['8.8.8.8', '10.0.0.1'], ['::1'], []]) {
    let asked = 0
    const find = (host, options, done) => {
      asked++
      done(null, addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })))
    }
    assert.deepEqual(await makeGet({ find })('https://inside.example/table.json'), { status: 0 }, String(addresses))
    assert.equal(asked, 1)
  }
})

test('a bare address and anything that is not https is never opened', async () => {
  const find = () => assert.fail('nobody should ask for a name')
  for (const url of ['https://127.0.0.1/table.json', 'https://2130706433/', 'https://[::1]/table.json', 'http://example.org/table.json', 'file:///etc/passwd', 'no address'])
    assert.deepEqual(await makeGet({ find })(url), { status: 0 }, url)
})

test('a reader with it finds nothing where nothing may be read', async () => {
  const find = (host, options, done) => done(null, [{ address: '192.168.0.10', family: 4 }])
  const result = await readWave('https://inside.example/table', { get: makeGet({ find }) })
  assert.equal(result.at, 'nothing')
  assert.equal(result.wave, null)
})

test('whatever a server sends, an answer comes back, and in time', async (t) => {
  const json = { 'content-type': 'application/json; charset=utf-8' }
  const says = (status, headers, body) => (_, answer) => answer.writeHead(status, headers).end(body)
  const raw = (words) => (_, answer) => answer.socket.write(words)
  const cases = {
    '/right': [says(200, json, '{}'), { status: 200, body: '{}' }],
    '/hints-first': [
      (_, answer) => {
        answer.socket.write('HTTP/1.1 103 Early Hints\r\n\r\n')
        answer.writeHead(200, json).end('{}')
      },
      { status: 200, body: '{}' },
    ],
    '/leads-on': [says(302, { location: '/right' }), { status: 302, moved: true }],
    '/gone': [says(410, json, '{}'), { status: 410 }],
    '/a-page': [says(200, { 'content-type': 'text/html' }, '{}'), { status: 415 }],
    '/packed': [says(200, { ...json, 'content-encoding': 'gzip' }, '{}'), { status: 415 }],
    '/no-utf-8': [says(200, json, Buffer.from([0x7b, 0xe9, 0x7d])), { status: 200, body: '' }],
    '/too-large': [says(200, json, 'a'.repeat(2 ** 20)), { status: 200, body: ' '.repeat(LIMITS.file + 1) }],
    '/cut-off': [says(200, { ...json, 'content-length': 99 }, '{}'), { status: 0 }],
    '/never-ends': [
      (_, answer) => {
        answer.writeHead(200, json).write(' ')
        const more = setInterval(() => answer.write(' '), 20)
        answer.on('close', () => clearInterval(more))
      },
      { status: 0 },
    ],
    '/says-nothing': [() => {}, { status: 0 }],
    '/another-protocol': [raw('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: x\r\n\r\n'), { status: 0 }],
    '/no-http': [raw('hello\r\n\r\n'), { status: 0 }],
    '/endless-headers': [raw('HTTP/1.1 200 OK\r\nx: ' + 'a'.repeat(200000)), { status: 0 }],
  }
  const server = http.createServer({ strictContentLength: false }, (question, answer) => cases[question.url][0](question, answer))
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  // The request as it is, only to this machine and without a certificate.
  const send = (url, options) => http.request({ ...options, lookup: undefined, host: '127.0.0.1', port: server.address().port, path: url.pathname })
  const get = makeGet({ send, wait: 1500 })
  await Promise.all(
    Object.entries(cases).map(async ([path, [, expected]]) => {
      const late = new Promise((done) => setTimeout(done, 4000, 'nothing came back').unref())
      assert.deepEqual(await Promise.race([get('https://example.org' + path), late]), expected, path)
    }),
  )
})
