import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import {
  configureMcpStorage,
  loginMcp,
  remoteOptions,
  forgetMcpLogin
} from '../src/main/services/mcp-oauth.ts'

async function run(): Promise<void> {
  const disk = new Map<string, string>()
  const store = {
    read: (id: string) => disk.get(id),
    write: (id: string, value: string) => disk.set(id, value),
    remove: (id: string) => disk.delete(id)
  }
  configureMcpStorage(store)
  let issuer = ''
  const server = createServer(async (req, res) => {
    res.setHeader('content-type', 'application/json')
    if (req.url?.startsWith('/.well-known/oauth-protected-resource'))
      return res.end(JSON.stringify({ resource: issuer + '/mcp', authorization_servers: [issuer] }))
    if (req.url?.startsWith('/.well-known/oauth-authorization-server'))
      return res.end(
        JSON.stringify({
          issuer,
          authorization_endpoint: issuer + '/authorize',
          token_endpoint: issuer + '/token',
          registration_endpoint: issuer + '/register',
          response_types_supported: ['code'],
          code_challenge_methods_supported: ['S256']
        })
      )
    if (req.url === '/register') {
      let body = ''
      for await (const chunk of req) body += chunk
      return res.end(JSON.stringify({ ...JSON.parse(body), client_id: 'test' }))
    }
    if (req.url === '/token') {
      let body = ''
      for await (const chunk of req) body += chunk
      assert.ok(new URLSearchParams(body).get('code_verifier'))
      return res.end(JSON.stringify({ access_token: 'test-token', token_type: 'Bearer' }))
    }
    if (req.headers.authorization !== 'Bearer test-token')
      res.writeHead(401, {
        'WWW-Authenticate': `Bearer resource_metadata="${issuer}/.well-known/oauth-protected-resource"`
      })
    res.end('{}')
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const addr = server.address()
    assert.ok(addr && typeof addr !== 'string')
    issuer = `http://127.0.0.1:${addr.port}`
    const cfg = { type: 'remote' as const, url: issuer + '/mcp' }
    const options = remoteOptions('test', cfg)
    assert.ok(options.fetch)
    assert.equal((await options.fetch(cfg.url)).status, 401)
    assert.ok(options.challenge)
    await loginMcp('test', cfg.url, options.challenge, AbortSignal.timeout(5000), async (href) => {
      const params = new URL(href).searchParams
      assert.equal(params.get('code_challenge_method'), 'S256')
      const callback = new URL(params.get('redirect_uri')!)
      callback.searchParams.set('code', 'test')
      assert.equal((await fetch(callback)).status, 400)
      callback.searchParams.set('state', params.get('state')!)
      assert.equal((await fetch(callback)).status, 200)
    })
    assert.equal((await remoteOptions('test', cfg).fetch!(cfg.url)).status, 200)
    configureMcpStorage(store)
    assert.equal(
      (await remoteOptions('test', { ...cfg, url: issuer + '/other' }).fetch!(issuer + '/other'))
        .status,
      401
    )
    assert.equal((await remoteOptions('test', cfg).fetch!(cfg.url)).status, 200)
    forgetMcpLogin('test')
    configureMcpStorage(store)
    assert.equal((await remoteOptions('test', cfg).fetch!(cfg.url)).status, 401)
  } finally {
    server.close()
  }
}
void run()
