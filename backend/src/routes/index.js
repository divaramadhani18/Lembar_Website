const express = require('express');

const router = express.Router();

router.use('/auth', require('./auth'));
router.use('/books', require('./books'));
router.use('/genres', require('./genres'));
router.use('/favorites', require('./favorites'));
router.use('/cart', require('./cart'));
router.use('/orders', require('./orders'));
router.use('/checkout', require('./checkout'));
router.use('/merch-rules', require('./merch-rules'));

module.exports = router;
