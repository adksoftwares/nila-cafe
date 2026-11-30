import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool, query } from '../db.js';
import { demoUsers, demoShops } from '../state.js';
import { auth, authLimiter, safeUser, sign } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema } from '../schemas/auth.js';

const router = Router();

// Auth Login
router.post('/login', authLimiter, validateBody(loginSchema), async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    let u;
    if (pool) {
      const rows = await query('SELECT * FROM users WHERE lower(email) = lower($1) AND active = true', [email]);
      u = rows[0];
      if (u && !(await bcrypt.compare(password, u.password_hash))) {
        u = null;
      }
    } else {
      u = demoUsers.find(x => x.email.toLowerCase() === email && x.password === password && x.active);
    }

    if (!u) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    res.json({ token: sign(u), user: safeUser(u) });
  } catch (e) {
    res.status(503).json({
      error: 'Login service unavailable. Check database configuration.',
      detail: process.env.NODE_ENV === 'development' ? e.message : undefined
    });
  }
});

// Auth Current Session
router.get('/me', auth, async (req, res) => {
  try {
    let u;
    if (pool) {
      u = (await query('SELECT id, name, email, role, shop_id, active FROM users WHERE id = $1', [req.user.sub]))[0];
    } else {
      u = demoUsers.find(x => x.id === req.user.sub);
    }

    if (!u || !u.active) {
      return res.status(401).json({ error: 'Account is inactive.' });
    }

    res.json({ user: safeUser(u) });
  } catch {
    res.status(503).json({ error: 'Could not verify session.' });
  }
});

// Auth Change Password
router.post('/change-password', auth, async (req, res) => {
  const currentPassword = String(req.body.currentPassword || '').trim();
  const newPassword = String(req.body.newPassword || '').trim();

  if (!newPassword || newPassword.length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters long.' });
  }

  try {
    if (pool) {
      const rows = await query('SELECT * FROM users WHERE id = $1', [req.user.sub]);
      const u = rows[0];
      if (!u) return res.status(404).json({ error: 'User not found.' });

      if (currentPassword) {
        const matches = await bcrypt.compare(currentPassword, u.password_hash);
        if (!matches) {
          return res.status(400).json({ error: 'Current password is incorrect.' });
        }
      }

      const newHash = await bcrypt.hash(newPassword, 12);
      await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.sub]);
      return res.json({ success: true, message: 'Password updated successfully. Please use it on your next login.' });
    }

    const u = demoUsers.find(x => x.id === req.user.sub);
    if (!u) return res.status(404).json({ error: 'User not found.' });

    if (currentPassword && u.password && u.password !== currentPassword) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    u.password = newPassword;
    if (u.shop_id) {
      const shop = demoShops.find(s => s.id === u.shop_id);
      if (shop) {
        shop.password = newPassword;
        shop.owner_password = newPassword;
      }
    }
    return res.json({ success: true, message: 'Password updated successfully. Please use it on your next login.' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not change password.' });
  }
});

export default router;
