const express = require('express');
const router = express.Router();
const productService = require('./productService');
const { authMiddleware, checkPermission } = require('../../core/authMiddleware');

router.get('/', authMiddleware, async (req, res) => {
    try {
        const products = await productService.getAllProducts();
        res.json(products);
    } catch (err) {
        console.error('[PRODUCT ERROR] Get all products failed:', err);
        res.status(500).json({ error: 'Failed to retrieve products.' });
    }
});

router.post('/', authMiddleware, checkPermission('manage_company'), async (req, res) => {
    const { name } = req.body;
    if (!name) {
        return res.status(400).json({ error: 'Name is required.' });
    }
    try {
        const product = await productService.createProduct(name);
        res.json({ success: true, product });
    } catch (err) {
        console.error('[PRODUCT ERROR] Create product failed:', err);
        res.status(500).json({ error: 'Failed to create product.' });
    }
});

module.exports = router;
