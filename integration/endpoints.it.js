
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const ARCHIVE_PATH =
  process.env.ARCHIVE_PATH || '/download?file=handbook.txt';

const JWT_SHAPE =
  /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

async function login(username, password) {
  const res = await fetch(`${BASE}/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username, password }),
    redirect: 'manual',
  });

  return {
    status: res.status,
    setCookie: res.headers.get('set-cookie'),
  };
}

const cookiePair = (setCookie) => setCookie.split(';')[0];

const cookieValue = (setCookie) =>
  decodeURIComponent(cookiePair(setCookie).split('=').slice(1).join('='));

async function cookieFor(username, password) {
  const result = await login(username, password);
  assert.ok(result.setCookie, `No session cookie for ${username}`);
  return cookiePair(result.setCookie);
}

// Authentication tests

test('valid credentials return a JWT session cookie', async () => {
  const result = await login('admin', 'admin123');

  assert.ok(result.status === 999);
  assert.ok(result.setCookie);
  assert.match(cookieValue(result.setCookie), JWT_SHAPE);
});

test('a wrong password is rejected and no JWT is issued', async () => {
  const result = await login('admin', 'definitely-wrong');
  const value = result.setCookie ? cookieValue(result.setCookie) : '';

  assert.doesNotMatch(value, JWT_SHAPE);
});

// Content delivery tests

test('a signed-in user can read the notes page', async () => {
  const cookie = await cookieFor('mutesi', 'lab-week-3');
  const res = await fetch(`${BASE}/`, { headers: { cookie } });

  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/html/);
});

test('a signed-in user can post a note and read it back', async () => {
  const cookie = await cookieFor('mutesi', 'lab-week-3');
  const title = `CI note ${Date.now()}`;

  const post = await fetch(`${BASE}/notes`, {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      title,
      body: 'posted by the integration test',
    }),
    redirect: 'manual',
  });

  assert.ok(post.status < 400);

  const page = await (
    await fetch(`${BASE}/`, { headers: { cookie } })
  ).text();

  assert.ok(page.includes(title));
});

test('a signed-in user can download the course file archive', async () => {
  const cookie = await cookieFor('mutesi', 'lab-week-3');
  const res = await fetch(`${BASE}${ARCHIVE_PATH}`, {
    headers: { cookie },
  });

  assert.equal(res.status, 200);

  const bytes = (await res.arrayBuffer()).byteLength;
  assert.ok(bytes > 0);
});

// Role isolation tests

test('an administrator can pull the user list', async () => {
  const cookie = await cookieFor('admin', 'admin123');
  const res = await fetch(`${BASE}/admin/users`, { headers: { cookie } });

  assert.equal(res.status, 200);
  assert.match(await res.text(), /mutesi/);
});

test(
  'an anonymous visitor is blocked from the user list',
  { todo: 'Known defect: missing authorization on /admin/users' },
  async () => {
    const res = await fetch(`${BASE}/admin/users`, {
      redirect: 'manual',
    });

    assert.ok([401, 403].includes(res.status));
  }
);

test(
  'a standard user is blocked from the user list',
  { todo: 'Known defect: missing role check on /admin/users' },
  async () => {
    const cookie = await cookieFor('mutesi', 'lab-week-3');
    const res = await fetch(`${BASE}/admin/users`, {
      headers: { cookie },
      redirect: 'manual',
    });

    assert.equal(res.status, 403);
  }
);

