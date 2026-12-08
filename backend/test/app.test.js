const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');

test('health endpoint returns the API status envelope', async () => {
  const response = await request(app).get('/health');

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.status, 'ok');
});

test('unknown endpoints return the standard error envelope', async () => {
  const response = await request(app).get('/api/does-not-exist');

  assert.equal(response.status, 404);
  assert.equal(response.body.success, false);
  assert.deepEqual(response.body.errors, []);
});

test('registration rejects a client-supplied role before database access', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Pembaca', email: 'reader@example.test', password: 'password123', role: 'admin' });

  assert.equal(response.status, 422);
  assert.equal(response.body.success, false);
  assert.equal(response.body.message, 'Data yang dikirim tidak valid.');
});

test('protected endpoints reject requests without a token', async () => {
  const response = await request(app).get('/api/cart');

  assert.equal(response.status, 401);
  assert.equal(response.body.success, false);
});
