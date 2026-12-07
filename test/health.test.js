'use strict';
// test/health.test.js - proves /health is mounted and the database answers
const { test, before, after } = require('node:test');
const assert = require('node:assert');
// Use a throw-away in-memory database and a dummy secret for the test run
process.env.DB_PATH = ':memory:';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret';
const { createApp } = require('../src/server.js');
let server, base;
before(async () => {
 // Port 0 asks the OS for any free port, so tests never clash with a running app
 server = createApp().listen(0);
 await new Promise((r) => server.once('listening', r));
 base = 'http://127.0.0.1:' + server.address().port;
});
after(() => server.close());
test('/health reports ok when the database answers', async () => {
 const res = await fetch(base + '/health');
 assert.strictEqual(res.status, 200);
 assert.deepStrictEqual(await res.json(), { status: 'ok' });
});
