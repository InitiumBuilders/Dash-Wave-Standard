/* Does the `get` for servers stay outside?      npm test
   No request leaves this machine: the DNS is played, and no answer it gives leads anywhere. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isPublic, makeGet } from '../src/get-public.js'
import { readWave } from '../src/dashwave.js'

test('it knows which addresses are public', () => {
  for (const address of ['1.1.1.1', '8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.0.1', '2606:4700::1111'])
    assert.ok(isPublic(address), address)
  for (const address of [
    ...['0.0.0.0', '10.0.0.1', '100.64.0.1', '127.0.0.1', '127.255.255.255', '169.254.169.254', '172.16.0.1'],
    ...['172.31.255.255', '192.168.1.1', '198.18.0.1', '203.0.113.7', '224.0.0.1', '255.255.255.255'],
    ...['::', '::1', '::ffff:127.0.0.1', '::ffff:8.8.8.8', '64:ff9b::7f00:1', 'fc00::1', 'fe80::1', 'ff02::1'],
    ...['2001:db8::1', '2002:7f00:1::', '2001::1', 'localhost', ''],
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
