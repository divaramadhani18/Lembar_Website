require('dotenv').config();
process.env.JWT_SECRET ||= 'integration-test-secret-0123456789-abcdef';

const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/database');

test('database-backed API contract, authorization, checkout, and rollback', {
  skip: process.env.RUN_DB_TESTS !== '1'
}, async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const adminEmail = `integration-admin-${suffix}@example.test`;
  const userEmail = `integration-user-${suffix}@example.test`;
  const otherEmail = `integration-other-${suffix}@example.test`;
  const password = 'integration-pass-123';
  const createdBookIds = [];
  let adminId;
  let userId;
  let otherUserId;
  let merchStocks = [];

  try {
    const [genres] = await pool.execute('SELECT id FROM genres ORDER BY id LIMIT 1');
    assert.ok(genres.length, 'seed at least one genre before integration tests');

    const [rules] = await pool.execute(
      'SELECT id, min_quantity, stock FROM merch_rules WHERE min_quantity IN (3, 5)'
    );
    assert.equal(rules.length, 2, 'seed both merchandise thresholds before integration tests');
    merchStocks = rules.map((rule) => ({ id: rule.id, stock: Number(rule.stock) }));

    const adminHash = await bcrypt.hash(password, 4);
    const [adminResult] = await pool.execute(
      'INSERT INTO users (name, email, password_hash, `role`) VALUES (?, ?, ?, ?)',
      ['Integration Admin', adminEmail, adminHash, 'admin']
    );
    adminId = adminResult.insertId;

    const registerUser = async (email, name) => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ name, email, password });
      assert.equal(response.status, 201);
      return response.body.data.id;
    };

    userId = await registerUser(userEmail, 'Integration User');
    otherUserId = await registerUser(otherEmail, 'Other Integration User');

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password });
    assert.equal(adminLogin.status, 200);
    const adminAuth = { Authorization: `Bearer ${adminLogin.body.data.token}` };

    const userLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: userEmail, password });
    assert.equal(userLogin.status, 200);
    const userAuth = { Authorization: `Bearer ${userLogin.body.data.token}` };

    const otherLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: otherEmail, password });
    assert.equal(otherLogin.status, 200);
    const otherAuth = { Authorization: `Bearer ${otherLogin.body.data.token}` };

    const invalidGenreBook = await request(app)
      .post('/api/books')
      .set(adminAuth)
      .send({
        title: 'Invalid Genre Integration Book',
        author: 'Integration Author',
        genre_id: 4294967295,
        category: 'novel',
        synopsis: 'Integration test book',
        price: 50000,
        stock: 10
      });
    assert.equal(invalidGenreBook.status, 422);
    assert.equal(invalidGenreBook.body.errors[0].field, 'genre_id');

    const createBook = async (title, stock) => {
      const response = await request(app)
        .post('/api/books')
        .set(adminAuth)
        .send({
          title,
          author: 'Integration Author',
          genre_id: genres[0].id,
          category: 'novel',
          synopsis: 'Temporary book for automated database integration testing.',
          price: 50000,
          stock
        });
      assert.equal(response.status, 201);
      createdBookIds.push(response.body.data.id);
      return response.body.data.id;
    };

    const checkoutBookId = await createBook(`Integration Checkout ${suffix}`, 10);
    const rollbackBookId = await createBook(`Integration Rollback ${suffix}`, 1);

    const updatedBook = await request(app)
      .put(`/api/books/${rollbackBookId}`)
      .set(adminAuth)
      .send({
        title: `Integration Updated ${suffix}`,
        author: 'Integration Author',
        genre_id: genres[0].id,
        category: 'komik',
        synopsis: 'Updated integration test book.',
        price: 51000,
        stock: 1
      });
    assert.equal(updatedBook.status, 200);
    assert.equal(updatedBook.body.data.category, 'komik');
    assert.ok(updatedBook.body.data.genre);
    assert.ok(updatedBook.body.data.created_at);

    const unchangedBook = await request(app)
      .put(`/api/books/${rollbackBookId}`)
      .set(adminAuth)
      .send({
        title: `Integration Updated ${suffix}`,
        author: 'Integration Author',
        genre_id: genres[0].id,
        category: 'komik',
        synopsis: 'Updated integration test book.',
        price: 51000,
        stock: 1
      });
    assert.equal(unchangedBook.status, 200);

    const invalidGenreUpdate = await request(app)
      .put(`/api/books/${rollbackBookId}`)
      .set(adminAuth)
      .send({
        title: `Integration Updated ${suffix}`,
        author: 'Integration Author',
        genre_id: 4294967295,
        category: 'komik',
        synopsis: 'Updated integration test book.',
        price: 51000,
        stock: 1
      });
    assert.equal(invalidGenreUpdate.status, 422);

    const firstFavorite = await request(app)
      .post('/api/favorites')
      .set(userAuth)
      .send({ book_id: checkoutBookId });
    assert.equal(firstFavorite.status, 201);
    const duplicateFavorite = await request(app)
      .post('/api/favorites')
      .set(userAuth)
      .send({ book_id: checkoutBookId });
    assert.equal(duplicateFavorite.status, 409);

    const addToCart = async (bookId, quantity) => request(app)
      .post('/api/cart')
      .set(userAuth)
      .send({ book_id: bookId, quantity });

    assert.equal((await addToCart(checkoutBookId, 11)).status, 409);
    assert.equal((await addToCart(checkoutBookId, 2)).status, 201);
    assert.equal((await addToCart(checkoutBookId, 3)).status, 201);

    const cart = await request(app).get('/api/cart').set(userAuth);
    assert.equal(cart.status, 200);
    assert.equal(cart.body.data.total_quantity, 5);
    assert.equal(cart.body.data.merchandise.merch_name, 'Tote bag');

    const [[toteRule]] = await pool.execute(
      'SELECT id, stock FROM merch_rules WHERE min_quantity = 5'
    );
    const checkout = await request(app)
      .post('/api/checkout')
      .set(userAuth)
      .send({});
    assert.equal(checkout.status, 201);
    assert.equal(checkout.body.data.total_price, '250000.00');
    assert.equal(checkout.body.data.merch_name, 'Tote bag');

    const orderDetail = await request(app)
      .get(`/api/orders/${checkout.body.data.id}`)
      .set(userAuth);
    assert.equal(orderDetail.status, 200);
    assert.equal(orderDetail.body.data.items[0].book_title, `Integration Checkout ${suffix}`);
    assert.equal(Number(orderDetail.body.data.items[0].price), 50000);

    const privateOrder = await request(app)
      .get(`/api/orders/${checkout.body.data.id}`)
      .set(otherAuth);
    assert.equal(privateOrder.status, 404);
    assert.equal(Number((await pool.execute(
      'SELECT stock FROM merch_rules WHERE id = ?',
      [toteRule.id]
    ))[0][0].stock), Number(toteRule.stock) - 1);

    const threeItemCart = await addToCart(checkoutBookId, 3);
    assert.equal(threeItemCart.status, 201);
    const [[bookmarkRule]] = await pool.execute(
      'SELECT id FROM merch_rules WHERE min_quantity = 3'
    );
    await pool.execute('UPDATE merch_rules SET stock = 0 WHERE id = ?', [bookmarkRule.id]);
    const noGiftCart = await request(app).get('/api/cart').set(userAuth);
    assert.equal(noGiftCart.body.data.merchandise, null);
    const noGiftCheckout = await request(app)
      .post('/api/checkout')
      .set(userAuth)
      .send({});
    assert.equal(noGiftCheckout.status, 201);
    assert.equal(noGiftCheckout.body.data.merch_name, null);

    assert.equal((await addToCart(checkoutBookId, 1)).status, 201);
    assert.equal((await addToCart(rollbackBookId, 1)).status, 201);
    const [[firstBookBefore]] = await pool.execute(
      'SELECT stock FROM books WHERE id = ?',
      [checkoutBookId]
    );
    const [[ordersBefore]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM orders WHERE user_id = ?',
      [userId]
    );
    await pool.execute('UPDATE books SET stock = 0 WHERE id = ?', [rollbackBookId]);

    const failedCheckout = await request(app)
      .post('/api/checkout')
      .set(userAuth)
      .send({});
    assert.equal(failedCheckout.status, 409);
    const [[firstBookAfter]] = await pool.execute(
      'SELECT stock FROM books WHERE id = ?',
      [checkoutBookId]
    );
    const [[ordersAfter]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM orders WHERE user_id = ?',
      [userId]
    );
    const rollbackCart = await request(app).get('/api/cart').set(userAuth);
    assert.equal(Number(firstBookAfter.stock), Number(firstBookBefore.stock));
    assert.equal(Number(ordersAfter.total), Number(ordersBefore.total));
    assert.equal(rollbackCart.body.data.total_quantity, 2);

    const forbiddenGenreCreate = await request(app)
      .post('/api/genres')
      .set(userAuth)
      .send({ name: `Forbidden ${suffix}` });
    assert.equal(forbiddenGenreCreate.status, 403);

    const deletedBook = await request(app)
      .delete(`/api/books/${rollbackBookId}`)
      .set(adminAuth);
    assert.equal(deletedBook.status, 200);
    createdBookIds.splice(createdBookIds.indexOf(rollbackBookId), 1);
  } finally {
    let cleanupError;
    const cleanup = async (operation) => {
      try {
        await operation();
      } catch (error) {
        cleanupError = cleanupError || error;
      }
    };

    try {
      if (userId) {
        await cleanup(() => pool.execute('DELETE FROM orders WHERE user_id = ?', [userId]));
      }
      if (userId) await cleanup(() => pool.execute('DELETE FROM users WHERE id = ?', [userId]));
      if (otherUserId) await cleanup(() => pool.execute('DELETE FROM users WHERE id = ?', [otherUserId]));
      if (adminId) await cleanup(() => pool.execute('DELETE FROM users WHERE id = ?', [adminId]));
      if (createdBookIds.length) {
        const placeholders = createdBookIds.map(() => '?').join(', ');
        await cleanup(() => pool.execute(
          `DELETE FROM books WHERE id IN (${placeholders})`,
          createdBookIds
        ));
      }
      for (const rule of merchStocks) {
        await cleanup(() => pool.execute(
          'UPDATE merch_rules SET stock = ? WHERE id = ?',
          [rule.stock, rule.id]
        ));
      }
    } finally {
      await pool.end();
    }
    if (cleanupError) throw cleanupError;
  }
});
