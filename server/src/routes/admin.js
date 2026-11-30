import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query, pool } from '../db.js';
import { demoShops, demoUsers } from '../state.js';
import { auth, roles } from '../middleware/auth.js';

const router = Router();

// Admin: Get Shops with Passwords
router.get('/shops', auth, roles('admin'), async (req, res) => {
  try {
    if (pool) {
      const rows = await query(`
        SELECT s.*, 
               u.email AS owner_email,
               u.name AS owner_name,
               u.raw_password AS owner_password,
               COUNT(u.id)::int AS owners 
        FROM shops s 
        LEFT JOIN users u ON u.shop_id = s.id AND (u.role = 'owner' OR u.role = 'admin')
        GROUP BY s.id, u.email, u.name, u.raw_password 
        ORDER BY s.created_at DESC
      `);
      return res.json({ shops: rows });
    }

    // In demo / managed mode:
    const shopsWithPasswords = demoShops.map(s => {
      const owner = demoUsers.find(u => u.shop_id === s.id && (u.role === 'owner' || u.role === 'admin')) ||
                    demoUsers.find(u => (u.email && s.email && u.email.toLowerCase() === s.email.toLowerCase()) || 
                                        (u.name && s.name && u.name.toLowerCase() === s.name.toLowerCase()));
      return {
        ...s,
        owner_name: owner?.name || s.owner_name || s.name,
        owner_email: owner?.email || s.owner_email || s.email,
        owner_password: owner?.password || s.owner_password || s.password || 'nila_cafe@123',
        owners: 1
      };
    });

    res.json({ shops: shopsWithPasswords });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Admin: Create Shop
router.post('/shops', auth, roles('admin'), async (req, res) => {
  const { name, email, password, ownerName, phone = '', address = '' } = req.body;

  if (!name || !email || !password || !ownerName || password.length < 4) {
    return res.status(400).json({ error: 'Shop, owner name, email, and password (at least 4 chars) are required.' });
  }

  if (!pool) {
    const newId = `shop-${Date.now()}`;
    const newShop = {
      id: newId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : '',
      address: address ? address.trim() : '',
      password: password.trim(),
      owner_password: password.trim(),
      owner_email: email.trim().toLowerCase(),
      owner_name: ownerName.trim(),
      active: true,
      service_charge_enabled: false,
      service_charge_rate: 0,
      sscl_enabled: false,
      sscl_rate: 0,
      vat_enabled: false,
      vat_rate: 0,
      created_at: new Date().toISOString()
    };
    const newUser = {
      id: `u-${Date.now()}`,
      name: ownerName.trim(),
      email: email.trim().toLowerCase(),
      username: name.trim(),
      password: password.trim(),
      role: 'owner',
      shop_id: newId,
      active: true
    };
    demoShops.unshift(newShop);
    demoUsers.unshift(newUser);

    return res.status(201).json({
      shop: {
        ...newShop,
        owners: 1
      },
      user: newUser
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const shop = (await client.query(
      'INSERT INTO shops(name, email, phone, address) VALUES($1, $2, $3, $4) RETURNING *',
      [name, email.toLowerCase(), phone, address]
    )).rows[0];

    const hash = await bcrypt.hash(password, 12);
    const user = (await client.query(
      "INSERT INTO users(shop_id, name, email, password_hash, raw_password, role) VALUES($1, $2, $3, $4, $5, 'owner') RETURNING id, name, email, role, shop_id, active",
      [shop.id, ownerName, email.toLowerCase(), hash, password]
    )).rows[0];

    await client.query('COMMIT');
    res.status(201).json({
      shop: {
        ...shop,
        owner_name: ownerName,
        owner_email: email,
        owner_password: password,
        owners: 1
      },
      user
    });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(e.code === '23505' ? 409 : 500).json({
      error: e.code === '23505' ? 'Email already exists.' : 'Could not create shop.'
    });
  } finally {
    client.release();
  }
});

// Admin: Edit Shop Details (Name, Owner Name, Email, Phone, Address, Active)
router.patch('/shops/:id', auth, roles('admin'), async (req, res) => {
  const shopId = req.params.id;
  const { name, ownerName, email, phone, address, active } = req.body;

  try {
    if (pool) {
      const updates = [];
      const values = [];
      let idx = 1;

      if (name !== undefined) {
        updates.push(`name = $${idx++}`);
        values.push(String(name).trim());
      }
      if (email !== undefined) {
        updates.push(`email = $${idx++}`);
        values.push(String(email).trim().toLowerCase());
      }
      if (phone !== undefined) {
        updates.push(`phone = $${idx++}`);
        values.push(String(phone).trim());
      }
      if (address !== undefined) {
        updates.push(`address = $${idx++}`);
        values.push(String(address).trim());
      }
      if (active !== undefined) {
        updates.push(`active = $${idx++}`);
        values.push(Boolean(active));
      }

      if (updates.length > 0) {
        values.push(shopId);
        await query(`UPDATE shops SET ${updates.join(', ')} WHERE id = $${idx}`, values);
      }

      if (ownerName !== undefined || email !== undefined || active !== undefined) {
        const uUpdates = [];
        const uValues = [];
        let uIdx = 1;
        if (ownerName !== undefined) {
          uUpdates.push(`name = $${uIdx++}`);
          uValues.push(String(ownerName).trim());
        }
        if (email !== undefined) {
          uUpdates.push(`email = $${uIdx++}`);
          uValues.push(String(email).trim().toLowerCase());
        }
        if (active !== undefined) {
          uUpdates.push(`active = $${uIdx++}`);
          uValues.push(Boolean(active));
        }
        uValues.push(shopId);
        await query(`UPDATE users SET ${uUpdates.join(', ')} WHERE shop_id = $${uIdx} AND role = 'owner'`, uValues);
      }

      return res.json({ success: true, message: 'Shop details updated successfully.' });
    }

    // Demo Mode
    const shop = demoShops.find(s => s.id === shopId);
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });

    if (name !== undefined) shop.name = String(name).trim();
    if (email !== undefined) {
      shop.email = String(email).trim().toLowerCase();
      shop.owner_email = String(email).trim().toLowerCase();
    }
    if (phone !== undefined) shop.phone = String(phone).trim();
    if (address !== undefined) shop.address = String(address).trim();
    if (active !== undefined) shop.active = Boolean(active);
    if (ownerName !== undefined) shop.owner_name = String(ownerName).trim();

    const owner = demoUsers.find(u => u.shop_id === shopId) ||
                  demoUsers.find(u => u.email.toLowerCase() === (shop.email || '').toLowerCase());
    if (owner) {
      if (ownerName !== undefined) owner.name = String(ownerName).trim();
      if (email !== undefined) owner.email = String(email).trim().toLowerCase();
      if (name !== undefined) owner.username = String(name).trim();
      if (active !== undefined) owner.active = Boolean(active);
    }

    return res.json({
      success: true,
      message: 'Shop details updated successfully.',
      shop: {
        ...shop,
        owner_name: shop.owner_name || owner?.name || shop.name,
        owner_email: shop.email,
        owner_password: owner?.password || shop.password || 'nila_cafe@123'
      }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Admin: Edit / Change Shop Password
router.patch('/shops/:id/password', auth, roles('admin'), async (req, res) => {
  const { newPassword } = req.body;
  const shopId = req.params.id;

  if (!newPassword || String(newPassword).trim().length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters long.' });
  }

  const cleanPwd = String(newPassword).trim();

  try {
    if (pool) {
      const hash = await bcrypt.hash(cleanPwd, 12);
      await query("UPDATE users SET password_hash = $1, raw_password = $2 WHERE shop_id = $3", [hash, cleanPwd, shopId]);
      return res.json({ success: true, message: 'Shop password updated successfully.', newPassword: cleanPwd });
    }

    // Demo / In-Memory Mode
    const shop = demoShops.find(s => s.id === shopId);
    if (shop) {
      shop.password = cleanPwd;
      shop.owner_password = cleanPwd;
    }

    const owner = demoUsers.find(u => u.shop_id === shopId) ||
                  (shop ? demoUsers.find(u => u.email.toLowerCase() === (shop.email || '').toLowerCase()) : null);
    if (owner) {
      owner.password = cleanPwd;
    }

    return res.json({ success: true, message: 'Shop password updated successfully.', newPassword: cleanPwd });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
