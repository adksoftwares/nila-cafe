import { Router } from 'express';
import { pool, query } from '../db.js';
import { demoProducts } from '../state.js';
import { auth, roles } from '../middleware/auth.js';
import { queueRemoteCommand } from './remoteActions.js';

const router = Router();

// Products: Terminal/Mobile Sync endpoint (no token strictly required for local LAN POS terminals)
router.get('/sync', async (req, res) => {
  try {
    const shopName = req.query.shop_name;
    const shopId = req.query.shopId;

    if (pool) {
      let rows;
      if (shopId) {
        rows = await query(
          'SELECT id, code, name, category, takeaway_price, normal_price, stock, active FROM products WHERE shop_id = $1 AND active = TRUE ORDER BY name',
          [shopId]
        );
      } else if (shopName) {
        rows = await query(
          'SELECT p.id, p.code, p.name, p.category, p.takeaway_price, p.normal_price, p.stock, p.active FROM products p JOIN shops s ON s.id = p.shop_id WHERE LOWER(s.name) = LOWER($1) AND p.active = TRUE ORDER BY p.name',
          [shopName]
        );
      } else {
        rows = await query(
          'SELECT id, code, name, category, takeaway_price, normal_price, stock, active FROM products WHERE active = TRUE ORDER BY name'
        );
      }
      return res.json({ success: true, count: rows.length, products: rows });
    }

    // Demo Mode: return active demo products
    const activeProds = demoProducts.filter(p => p.active !== false);
    return res.json({ success: true, count: activeProds.length, products: activeProds });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// Products: List
router.get('/', auth, async (req, res) => {
  try {
    if (pool) {
      const targetShopId = req.user.role === 'admin' ? (req.query.shopId || null) : req.user.shop_id;

      if (req.user.role === 'admin' && !targetShopId) {
        const rows = await query(
          'SELECT p.*, s.name as shop_name FROM products p JOIN shops s ON s.id = p.shop_id ORDER BY s.name, p.name'
        );
        return res.json({ products: rows });
      }

      const rows = await query(
        'SELECT id, code, name, category, takeaway_price, normal_price, stock, active FROM products WHERE shop_id = $1 ORDER BY name',
        [targetShopId],
        req.user
      );
      return res.json({ products: rows });
    }

    res.json({ products: demoProducts });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Products: Create
router.post('/', auth, roles('owner', 'admin', 'manager', 'cashier'), async (req, res) => {
  const { code, name, category = 'General', takeaway_price, normal_price, stock = 0 } = req.body;
  const targetShopId = (req.user.role === 'admin' ? (req.body.shopId || req.query.shopId) : req.user.shop_id) || 'shop-demo';

  if (
    !code || !name ||
    !Number.isFinite(Number(takeaway_price)) || !Number.isFinite(Number(normal_price)) ||
    Number(takeaway_price) < 0 || Number(normal_price) < 0 ||
    !Number.isInteger(Number(stock)) || Number(stock) < 0
  ) {
    return res.status(400).json({ error: 'Enter valid product code, name, prices, and stock.' });
  }

  if (!pool) {
    const newProduct = {
      id: 'p' + Date.now(),
      code: code.trim(),
      name: name.trim(),
      category: category ? category.trim() : 'General',
      takeaway_price: Number(takeaway_price),
      normal_price: Number(normal_price),
      stock: Number(stock),
      active: true
    };
    demoProducts.unshift(newProduct);
    queueRemoteCommand({
      action: 'SYNC_PRODUCTS',
      shop_name: 'ALL',
      notes: `Admin added product: ${newProduct.name}`,
      payload: { action: 'CREATE', product: newProduct }
    });
    return res.status(201).json({ product: newProduct });
  }

  try {
    const rows = await query(
      'INSERT INTO products(shop_id, code, name, category, takeaway_price, normal_price, stock) VALUES($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [targetShopId, code.trim(), name.trim(), category, Number(takeaway_price), Number(normal_price), Number(stock)],
      req.user
    );
    const prod = rows[0];
    queueRemoteCommand({
      action: 'SYNC_PRODUCTS',
      shop_name: 'ALL',
      notes: `Admin added product: ${prod.name}`,
      payload: { action: 'CREATE', product: prod }
    });
    res.status(201).json({ product: prod });
  } catch (e) {
    res.status(e.code === '23505' ? 409 : 500).json({
      error: e.code === '23505' ? 'That product code already exists for this shop.' : 'Could not save product.'
    });
  }
});

// Products: Update / Edit
router.put('/:id', auth, roles('owner', 'admin', 'manager', 'cashier'), async (req, res) => {
  const { id } = req.params;
  const { code, name, category, takeaway_price, normal_price, stock, active } = req.body;

  if (!pool) {
    const idx = demoProducts.findIndex(p => p.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    demoProducts[idx] = {
      ...demoProducts[idx],
      ...(code !== undefined && { code: code.trim() }),
      ...(name !== undefined && { name: name.trim() }),
      ...(category !== undefined && { category: category.trim() }),
      ...(takeaway_price !== undefined && { takeaway_price: Number(takeaway_price) }),
      ...(normal_price !== undefined && { normal_price: Number(normal_price) }),
      ...(stock !== undefined && { stock: Number(stock) }),
      ...(active !== undefined && { active: Boolean(active) })
    };
    const updated = demoProducts[idx];
    queueRemoteCommand({
      action: 'SYNC_PRODUCTS',
      shop_name: 'ALL',
      notes: `Admin updated product: ${updated.name}`,
      payload: { action: 'UPDATE', product: updated }
    });
    return res.json({ product: updated });
  }

  try {
    const rows = await query(
      `UPDATE products
       SET code = COALESCE($1, code),
           name = COALESCE($2, name),
           category = COALESCE($3, category),
           takeaway_price = COALESCE($4, takeaway_price),
           normal_price = COALESCE($5, normal_price),
           stock = COALESCE($6, stock),
           active = COALESCE($7, active)
       WHERE id = $8
       RETURNING *`,
      [
        code ? code.trim() : null,
        name ? name.trim() : null,
        category ? category.trim() : null,
        takeaway_price !== undefined ? Number(takeaway_price) : null,
        normal_price !== undefined ? Number(normal_price) : null,
        stock !== undefined ? Number(stock) : null,
        active !== undefined ? Boolean(active) : null,
        id
      ],
      req.user
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const updated = rows[0];
    queueRemoteCommand({
      action: 'SYNC_PRODUCTS',
      shop_name: 'ALL',
      notes: `Admin updated product: ${updated.name}`,
      payload: { action: 'UPDATE', product: updated }
    });
    res.json({ product: updated });
  } catch (e) {
    res.status(e.code === '23505' ? 409 : 500).json({
      error: e.code === '23505' ? 'That product code already exists for this shop.' : 'Could not update product.'
    });
  }
});

// Products: Delete (Soft Delete or Purge)
router.delete('/:id', auth, roles('owner', 'admin', 'manager', 'cashier'), async (req, res) => {
  const { id } = req.params;

  if (!pool) {
    const idx = demoProducts.findIndex(p => p.id === id);
    let deletedName = id;
    if (idx !== -1) {
      deletedName = demoProducts[idx].name;
      demoProducts.splice(idx, 1);
    }
    queueRemoteCommand({
      action: 'SYNC_PRODUCTS',
      shop_name: 'ALL',
      notes: `Admin deleted product: ${deletedName}`,
      payload: { action: 'DELETE', productId: id }
    });
    return res.json({ success: true, message: 'Product deleted successfully.' });
  }

  try {
    try {
      await query('DELETE FROM products WHERE id = $1', [id], req.user);
    } catch {
      // If linked by foreign keys in sales/orders, soft-delete by deactivating
      await query('UPDATE products SET active = FALSE WHERE id = $1', [id], req.user);
    }
    queueRemoteCommand({
      action: 'SYNC_PRODUCTS',
      shop_name: 'ALL',
      notes: `Admin deleted product ID: ${id}`,
      payload: { action: 'DELETE', productId: id }
    });
    res.json({ success: true, message: 'Product deleted successfully.' });
  } catch (e) {
    res.status(500).json({ error: e.message || 'Could not delete product.' });
  }
});

export default router;
