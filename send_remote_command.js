import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, 'remote_commands.json');

const args = process.argv.slice(2);
const action = (args[0] || 'HELP').toUpperCase();

function loadCommands() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error loading:', e);
  }
  return [];
}

function saveCommands(cmds) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(cmds, null, 2), 'utf8');
}

if (action === 'HELP') {
  console.log(`
=====================================================
  ADK SmartPOS - Remote Instruction Commander
=====================================================
Usage:
  node send_remote_command.js CLEAR_ALL_BILLS [ShopName|ALL]
  node send_remote_command.js DELETE_BILL [ShopName] [BillNumber]
  node send_remote_command.js CREATE_ACCOUNT <username> <password> <shopName> [address] [phone]
  node send_remote_command.js LIST
  node send_remote_command.js PURGE_QUEUE

Examples:
  node send_remote_command.js CLEAR_ALL_BILLS "Nila Cafe"
  node send_remote_command.js CLEAR_ALL_BILLS ALL
  node send_remote_command.js DELETE_BILL "Nila Cafe" "NILA-1042"
  node send_remote_command.js CREATE_ACCOUNT "kandy" "123456" "Kandy Cafe" "Peradeniya Rd" "0771234567"
  node send_remote_command.js LIST
=====================================================
`);
  process.exit(0);
}

if (action === 'LIST') {
  const cmds = loadCommands();
  console.log(`\n📋 Active & Past Remote Commands (${cmds.length}):`);
  if (cmds.length === 0) {
    console.log('   (No commands queued yet)');
  } else {
    cmds.forEach((c, idx) => {
      const acks = c.acknowledged_devices && c.acknowledged_devices.length > 0
        ? `Executed by: ${c.acknowledged_devices.join(', ')}`
        : '⏳ PENDING EXECUTION';
      console.log(` ${idx + 1}. [${c.action}] Target Shop: "${c.shop_name}" | ID: ${c.id}`);
      if (c.bill_number) console.log(`    Bill: ${c.bill_number}`);
      if (c.payload) console.log(`    Payload: ${c.payload}`);
      console.log(`    Status: ${acks} | Created: ${c.created_at}`);
    });
  }
  console.log('');
  process.exit(0);
}

if (action === 'PURGE_QUEUE') {
  saveCommands([]);
  console.log('✅ Remote command queue cleared.');
  process.exit(0);
}

// Handling CREATE_ACCOUNT action
let targetShop = 'ALL';
let billNumber = null;
let payload = null;

if (action === 'CREATE_ACCOUNT') {
  const username = args[1];
  const password = args[2];
  const shopName = args[3] || 'My Store';
  const address = args[4] || '';
  const phone = args[5] || '';

  if (!username || !password) {
    console.error('❌ Error: username and password are required for CREATE_ACCOUNT.');
    console.error('Usage: node send_remote_command.js CREATE_ACCOUNT <username> <password> <shopName> [address] [phone]');
    process.exit(1);
  }

  targetShop = 'ALL';
  payload = JSON.stringify({
    username: username.trim(),
    password: password.trim(),
    shopName: shopName.trim(),
    address: address.trim(),
    phone: phone.trim()
  });
} else if (action === 'CLEAR_ALL_BILLS') {
  targetShop = args[1] || 'ALL';
} else if (action === 'DELETE_BILL') {
  targetShop = args[1] || 'ALL';
  billNumber = args[2] || null;
} else {
  targetShop = args[1] || 'ALL';
}

// Register new remote command
const commands = loadCommands();
const newCmd = {
  id: `cmd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  action: action,
  shop_name: targetShop.trim(),
  bill_number: billNumber ? billNumber.trim() : null,
  payload: payload,
  notes: `Command issued via ADK Remote Commander on ${new Date().toLocaleString()}`,
  created_at: new Date().toISOString(),
  acknowledged_devices: []
};

commands.unshift(newCmd);
saveCommands(commands);

console.log(`\n🚀 REMOTE COMMAND SENT SUCCESSFULLY!`);
console.log(`   Action   : ${newCmd.action}`);
console.log(`   Target   : ${newCmd.shop_name}`);
if (newCmd.bill_number) console.log(`   Bill No  : ${newCmd.bill_number}`);
if (newCmd.payload) console.log(`   Payload  : ${newCmd.payload}`);
console.log(`   CommandID: ${newCmd.id}`);
console.log(`\n📲 When the user's phone connects/opens the app, this command will be executed automatically!`);
