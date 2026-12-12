const assert = require('assert');
const { parseRpc, probeNseMcp } = require('../src/utils/nseMcpProbe');
assert.deepStrictEqual(parseRpc('{"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"a"}]}}').result.tools[0].name, 'a');
assert.strictEqual(parseRpc('event: message\ndata: {"id":2,"result":{"tools":[{"name":"b"}]}}\n\n').result.tools[0].name, 'b');
assert.strictEqual(parseRpc('<html>blocked</html>'), null);
(async () => {
  const logs = [], calls = [];
  const axios = { post: async (url, body) => { calls.push(body.method); if (body.method === 'initialize') return { status: 200, data: '{"jsonrpc":"2.0","id":1,"result":{}}', headers: { 'mcp-session-id': 'x' } };
    if (body.method === 'tools/list') return { status: 200, data: 'data: {"id":2,"result":{"tools":[{"name":"get_quote","description":"Live quote"}]}}\n', headers: {} }; return { status: 202, data: '', headers: {} }; } };
  await probeNseMcp(axios, m => logs.push(m));
  assert.ok(logs.some(l => l.includes('tool get_quote')), logs.join('\n'));
  const dead = { post: async () => { throw Object.assign(new Error('blocked'), { code: 'ECONNRESET' }); } };
  const l2 = []; await probeNseMcp(dead, m => l2.push(m)); assert.ok(l2.every(l => l.includes('probe failed')));
  console.log('nseMcpProbe OK');
})();
