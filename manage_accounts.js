import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, 'remote_commands.json');

const args = process.argv.slice(2);
const command = (args[0] || 'HELP').toUpperCase();

function loadCommands() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error loading commands:', e);
  }
  return [];
}

function saveCommands(cmds) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(cmds, null, 2), 'utf8');
}

if (command === 'HELP') {
  console.log(`
=====================================================
  ADK SmartPOS - Admin Shop Accounts Manager
=====================================================
Usage:
  node manage_accounts.js CREATE <username> <password> <shopName> [address] [phone]
  node manage_accounts.js PASSWORD <shopName|username> <newPassword>
  node manage_accounts.js LIST

Examples:
  node manage_accounts.js CREATE kandy cafe123 "Kandy Cafe" "Main St, Kandy" "0771234567"
  node manage_accounts.js PASSWORD "Kandy Cafe" newpass456
  node manage_accounts.js LIST
=====================================================
`);
  process.exit(0);
}

if (command === 'LIST') {
  const cmds = loadCommands();
  console.log(`\n📋 Recent Admin Instructions in Queue (${cmds.length}):`);
  if (cmds.length === 0) {
    console.log('   (No queued commands)');
  } else {
    cmds.forEach((c, idx) => {
      console.log(` ${idx + 1}. [${c.action}] Shop: "${c.shop_name}" | ID: ${c.id}`);
      if (c.payload) console.log(`    Data: ${c.payload}`);
    });
  }
  console.log('');
  process.exit(0);
}

if (command === 'PASSWORD') {
  const target = args[1];
  const newPassword = args[2];

  if (!target || !newPassword) {
    console.error('❌ Error: Both <shopName|username> and <newPassword> are required!');
    console.error('Usage: node manage_accounts.js PASSWORD <shopName|username> <newPassword>');
    process.exit(1);
  }

  const commands = loadCommands();
  const newCmd = {
    id: `cmd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action: 'UPDATE_PASSWORD',
    shop_name: target.trim(),
    bill_number: null,
    payload: JSON.stringify({
      target: target.trim(),
      newPassword: newPassword.trim()
    }),
    notes: `Password updated to "${newPassword.trim()}" by Admin on ${new Date().toLocaleString()}`,
    created_at: new Date().toISOString(),
    acknowledged_devices: []
  };

  commands.unshift(newCmd);
  saveCommands(commands);

  console.log(`\n✅ SHOP PASSWORD UPDATE QUEUED!`);
  console.log(`   Target       : ${target}`);
  console.log(`   New Password : ${newPassword}`);
  console.log(`\n📲 Synced with admin dashboard & connected POS terminals!`);
  process.exit(0);
}

if (command === 'CREATE') {
  const username = args[1];
  const password = args[2];
  const shopName = args[3] || 'My Store';
  const address = args[4] || '';
  const phone = args[5] || '';

  if (!username || !password) {
    console.error('❌ Error: Both <username> and <password> are required!');
    console.error('Usage: node manage_accounts.js CREATE <username> <password> <shopName> [address] [phone]');
    process.exit(1);
  }

  const commands = loadCommands();
  const newCmd = {
    id: `cmd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action: 'CREATE_ACCOUNT',
    shop_name: 'ALL',
    bill_number: null,
    payload: JSON.stringify({
      username: username.trim(),
      password: password.trim(),
      shopName: shopName.trim(),
      address: address.trim(),
      phone: phone.trim()
    }),
    notes: `Account created by Admin on ${new Date().toLocaleString()}`,
    created_at: new Date().toISOString(),
    acknowledged_devices: []
  };

  commands.unshift(newCmd);
  saveCommands(commands);

  console.log(`\n✅ SHOP ACCOUNT CREATED & PROVISIONED!`);
  console.log(`   Username  : ${username}`);
  console.log(`   Password  : ${password}`);
  console.log(`   Shop Name : ${shopName}`);
  console.log(`   Address   : ${address || 'N/A'}`);
  console.log(`   Phone     : ${phone || 'N/A'}`);
  console.log(`\n📲 When the user's POS phone opens or syncs, this account will be automatically ready for login!`);
  console.log(`👉 You can now send this Username and Password to the shop owner.\n`);
  process.exit(0);
}

console.log('Unknown command. Run: node manage_accounts.js HELP');
