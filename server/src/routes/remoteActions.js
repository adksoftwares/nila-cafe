import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { demoShops, demoUsers } from '../state.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, '../../remote_commands.json');

function loadCommands() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error loading remote commands:', e);
  }
  return [];
}

function saveCommands(commands) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(commands, null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving remote commands:', e);
  }
}

/**
 * Programmatically queues a remote command for mobile POS terminals to receive
 */
export function queueRemoteCommand({ action, shop_name = 'ALL', bill_number = null, notes = '', payload = null }) {
  try {
    const commands = loadCommands();
    const newCommand = {
      id: `cmd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      action: action.toUpperCase(),
      shop_name: (shop_name || 'ALL').trim(),
      bill_number: bill_number || null,
      notes: notes || 'Instruction issued via remote admin',
      payload: payload ? (typeof payload === 'object' ? JSON.stringify(payload) : String(payload)) : null,
      created_at: new Date().toISOString(),
      acknowledged_devices: []
    };
    commands.unshift(newCommand);
    saveCommands(commands);
    return newCommand;
  } catch (e) {
    console.error('Error queuing remote command:', e);
    return null;
  }
}

/**
 * 1. Admin issues a remote command or mobile device reports state update
 * POST /api/remote-actions
 */
router.post('/', (req, res) => {
  const { action, shop_name, bill_number, notes, payload } = req.body;

  if (!action) {
    return res.status(400).json({ error: 'Action parameter is required (e.g. CLEAR_ALL_BILLS, DELETE_BILL, CREATE_ACCOUNT, SHOP_PASSWORD_UPDATED)' });
  }

  const actUpper = action.toUpperCase();

  // If a shop owner updated their password from mobile app, sync immediately into demo state
  if (actUpper === 'SHOP_PASSWORD_UPDATED' && payload) {
    try {
      const p = typeof payload === 'string' ? JSON.parse(payload) : payload;
      const sName = p.shopName || shop_name;
      const newPwd = p.newPassword;
      if (sName && newPwd) {
        const s = demoShops.find(x => x.name.toLowerCase() === sName.toLowerCase());
        if (s) {
          s.password = newPwd;
          s.owner_password = newPwd;
        }
        const u = demoUsers.find(x => (x.shop_id && s && x.shop_id === s.id) || (x.username && x.username.toLowerCase() === sName.toLowerCase()));
        if (u) {
          u.password = newPwd;
        }
      }
    } catch (e) {
      // ignore
    }
  }

  const commands = loadCommands();
  const newCommand = {
    id: `cmd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action: actUpper,
    shop_name: (shop_name || 'ALL').trim(),
    bill_number: bill_number || null,
    notes: notes || 'Instruction issued via remote admin',
    payload: payload ? (typeof payload === 'object' ? JSON.stringify(payload) : String(payload)) : null,
    created_at: new Date().toISOString(),
    acknowledged_devices: []
  };

  commands.unshift(newCommand);
  saveCommands(commands);

  res.status(201).json({
    success: true,
    message: `Remote command ${newCommand.action} registered for ${newCommand.shop_name}.`,
    command: newCommand
  });
});

/**
 * 2. Mobile app checks for pending instructions
 * GET /api/remote-actions/pending?shop_name=Nila+Cafe&device_id=abc
 */
router.get('/pending', (req, res) => {
  const shopName = (req.query.shop_name || '').trim().toLowerCase();
  const deviceId = (req.query.device_id || 'default_device').trim();

  const commands = loadCommands();
  const pending = commands.filter(cmd => {
    const isTargetShop = cmd.shop_name.toUpperCase() === 'ALL' ||
      cmd.shop_name.toLowerCase() === shopName;
    const isNotAcked = !cmd.acknowledged_devices.includes(deviceId);
    return isTargetShop && isNotAcked;
  });

  res.json({
    success: true,
    count: pending.length,
    commands: pending
  });
});

/**
 * 3. Mobile app acknowledges that the command was executed
 * POST /api/remote-actions/ack
 */
router.post('/ack', (req, res) => {
  const { command_id, device_id, shop_name } = req.body;
  if (!command_id) {
    return res.status(400).json({ error: 'command_id is required' });
  }

  const commands = loadCommands();
  const target = commands.find(c => c.id === command_id);

  if (target) {
    const devId = (device_id || 'default_device').trim();
    if (!target.acknowledged_devices.includes(devId)) {
      target.acknowledged_devices.push(devId);
      saveCommands(commands);
    }
  }

  res.json({ success: true, message: 'Command acknowledged.' });
});

/**
 * 4. List all remote commands history
 * GET /api/remote-actions
 */
router.get('/', (req, res) => {
  const commands = loadCommands();
  res.json({
    success: true,
    total: commands.length,
    commands: commands
  });
});

export default router;
