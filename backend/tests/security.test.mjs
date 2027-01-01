import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.API_URL || 'http://localhost:5000/api';
const { TEST_EMAIL, TEST_PASSWORD } = process.env;

const call = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, headers: res.headers, json: await res.json().catch(() => null) };
};

test('server is healthy and sends security headers', async () => {
  const res = await call('/health');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('private routes need a valid token', async () => {
  for (const path of ['/cart', '/orders', '/addresses', '/admin/orders', '/admin/analytics']) {
    assert.equal((await call(path)).status, 401, path);
  }
  assert.equal((await call('/cart', { token: 'fake.token.value' })).status, 401);
});

test('SQL injection text cannot log in', async () => {
  const res = await call('/auth/login', { method: 'POST', body: { email: "' OR 1=1 --", password: 'x' } });
  assert.ok([400, 401].includes(res.status));
});

test('unsigned webhook is rejected', async () => {
  const res = await call('/webhooks/razorpay', { method: 'POST', body: { event: 'payment.captured' } });
  assert.equal(res.status, 400);
});

test('customer limits', { skip: !TEST_EMAIL && 'set TEST_EMAIL and TEST_PASSWORD' }, async (t) => {
  const login = await call('/auth/login', { method: 'POST', body: { email: TEST_EMAIL, password: TEST_PASSWORD } });
  assert.equal(login.status, 200, 'login failed');
  const token = login.json.data.accessToken;

  await t.test('cannot use admin routes', async () => {
    assert.equal((await call('/admin/orders', { token })).status, 403);
  });
  await t.test('cannot open an unknown order', async () => {
    assert.equal((await call('/orders/ORD-000000-000000', { token })).status, 404);
  });
  await t.test('bad address is rejected', async () => {
    const res = await call('/addresses', { method: 'POST', token, body: { phone: '123' } });
    assert.equal(res.status, 400);
    assert.ok(res.json.errors.length > 0);
  });
});