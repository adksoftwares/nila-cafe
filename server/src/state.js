export const demoProducts = [
  { id: 'p1', code: 'TEA001', name: 'Tea', category: 'Drinks', takeaway_price: 130, normal_price: 100, stock: 100, active: true },
  { id: 'p2', code: 'BUN001', name: 'Round Chocolate Bun (Soft & Gooey)', category: 'Buns', takeaway_price: 200, normal_price: 200, stock: 50, active: true },
  { id: 'p3', code: 'BUN002', name: 'Long Chocolate Bun (With KitKat)', category: 'Buns', takeaway_price: 300, normal_price: 300, stock: 50, active: true },
  { id: 'p4', code: 'BUR001', name: 'Burger (Normal)', category: 'Burgers', takeaway_price: 150, normal_price: 150, stock: 50, active: true },
  { id: 'p5', code: 'BUR002', name: 'Burger (Special)', category: 'Burgers', takeaway_price: 250, normal_price: 250, stock: 50, active: true },
  { id: 'p6', code: 'SAN001', name: 'Sandwich (Normal)', category: 'Sandwiches', takeaway_price: 150, normal_price: 150, stock: 50, active: true },
  { id: 'p7', code: 'SAN002', name: 'Sandwich (Special)', category: 'Sandwiches', takeaway_price: 250, normal_price: 250, stock: 50, active: true }
];

export let demoSales = [];

export const demoUsers = [
  { id: 'u-admin', name: 'System Admin', email: 'admin@counterpoint.local', password: 'Admin123!', role: 'admin', shop_id: null, active: true },
  { id: 'u-owner', name: 'Nila Cafe', email: 'owner@counterpoint.local', username: 'Nila Cafe', password: 'nila_cafe@123', role: 'owner', shop_id: 'shop-demo', manager_pin: '8844', active: true },
  { id: 'u-manager', name: 'Store Manager', email: 'manager@counterpoint.local', password: 'Manager123!', role: 'manager', shop_id: 'shop-demo', manager_pin: '8844', active: true },
  { id: 'u-cashier', name: 'Cashier One', email: 'cashier@counterpoint.local', password: 'Cashier123!', role: 'cashier', shop_id: 'shop-demo', active: true },
  { id: 'u-waiter', name: 'Service Staff', email: 'waiter@counterpoint.local', password: 'Waiter123!', role: 'waiter', shop_id: 'shop-demo', active: true }
];

export const demoShops = [
  {
    id: 'shop-demo',
    name: 'Nila Cafe',
    email: 'owner@counterpoint.local',
    phone: '077 077 0738',
    address: 'Kaalikovil Road, Arayampathy, Batticaloa',
    active: true,
    service_charge_enabled: true,
    service_charge_rate: 10.0,
    sscl_enabled: true,
    sscl_rate: 2.5,
    vat_enabled: true,
    vat_rate: 18.0
  }
];

export const demoCustomers = [
  {
    id: 'cust-1',
    shop_id: 'shop-demo',
    name: 'Kasun Perera',
    phone: '0771234567',
    email: 'kasun@gmail.com',
    loyalty_points: 240,
    total_spent: 24000,
    total_visits: 12,
    created_at: new Date(Date.now() - 3600000 * 24 * 30).toISOString()
  },
  {
    id: 'cust-2',
    shop_id: 'shop-demo',
    name: 'Fatima Nazeer',
    phone: '0719876543',
    email: 'fatima.n@outlook.com',
    loyalty_points: 150,
    total_spent: 15500,
    total_visits: 8,
    created_at: new Date(Date.now() - 3600000 * 24 * 15).toISOString()
  },
  {
    id: 'cust-3',
    shop_id: 'shop-demo',
    name: 'Rohan De Silva',
    phone: '0754433221',
    email: 'rohan.desilva@yahoo.com',
    loyalty_points: 80,
    total_spent: 8000,
    total_visits: 4,
    created_at: new Date(Date.now() - 3600000 * 24 * 5).toISOString()
  }
];

export const demoPromotions = [
  {
    id: 'promo-1',
    shop_id: 'shop-demo',
    code: 'WELCOME10',
    title: '10% Welcome Discount',
    type: 'percentage',
    value: 10,
    min_order_amount: 500,
    active: true,
    created_at: new Date().toISOString()
  },
  {
    id: 'promo-2',
    shop_id: 'shop-demo',
    code: 'CAFE500',
    title: 'LKR 500 Off Large Orders',
    type: 'fixed',
    value: 500,
    min_order_amount: 2500,
    active: true,
    created_at: new Date().toISOString()
  },
  {
    id: 'promo-3',
    shop_id: 'shop-demo',
    code: 'HAPPYHOUR',
    title: '15% Happy Hour Special',
    type: 'percentage',
    value: 15,
    min_order_amount: 1000,
    active: true,
    created_at: new Date().toISOString()
  }
];

export const demoIdempotencyCache = new Map();

export let demoShift = {
  id: 'shift-demo-1',
  shop_id: 'shop-demo',
  user_id: 'u-owner',
  opened_at: new Date(Date.now() - 3600000 * 4).toISOString(),
  closed_at: null,
  opening_float: 5000,
  expected_cash: 5000,
  actual_cash: null,
  difference: null,
  status: 'open',
  notes: 'Morning shift opening float',
  denominations: {},
  variance_reason: null,
  z_counter: null
};

export function setDemoShift(s) {
  demoShift = s;
}

export let demoZCounter = 1;

export function getNextDemoZCounter() {
  return demoZCounter++;
}

export let demoShiftAdjustments = [];

export function setDemoShiftAdjustments(adj) {
  demoShiftAdjustments = adj;
}

export const kdsClients = new Map();

export function broadcastKDS(shopId, event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const [clientId, client] of kdsClients.entries()) {
    if (client.shopId === shopId || client.isAdmin) {
      try {
        client.res.write(payload);
      } catch {
        kdsClients.delete(clientId);
      }
    }
  }
}

export const demoIngredients = [
  { id: 'ing-1', shop_id: 'shop-demo', name: 'Chicken Patty', unit: 'pcs', stock: 50, min_stock_alert: 15, cost_per_unit: 350, active: true },
  { id: 'ing-2', shop_id: 'shop-demo', name: 'Burger Bun', unit: 'pcs', stock: 60, min_stock_alert: 20, cost_per_unit: 60, active: true },
  { id: 'ing-3', shop_id: 'shop-demo', name: 'Cheese Slice', unit: 'pcs', stock: 80, min_stock_alert: 25, cost_per_unit: 80, active: true },
  { id: 'ing-4', shop_id: 'shop-demo', name: 'Coffee Beans', unit: 'g', stock: 5000, min_stock_alert: 1000, cost_per_unit: 8.5, active: true },
  { id: 'ing-5', shop_id: 'shop-demo', name: 'Fresh Milk', unit: 'ml', stock: 10000, min_stock_alert: 2000, cost_per_unit: 0.5, active: true },
  { id: 'ing-6', shop_id: 'shop-demo', name: 'Potato Fries', unit: 'g', stock: 8000, min_stock_alert: 2000, cost_per_unit: 1.2, active: true }
];

export const demoRecipes = [
  // Chicken Burger (p1)
  { id: 'rec-1', shop_id: 'shop-demo', product_id: 'p1', ingredient_id: 'ing-1', ingredient_name: 'Chicken Patty', unit: 'pcs', quantity_required: 1 },
  { id: 'rec-2', shop_id: 'shop-demo', product_id: 'p1', ingredient_id: 'ing-2', ingredient_name: 'Burger Bun', unit: 'pcs', quantity_required: 1 },
  { id: 'rec-3', shop_id: 'shop-demo', product_id: 'p1', ingredient_id: 'ing-3', ingredient_name: 'Cheese Slice', unit: 'pcs', quantity_required: 1 },
  // French Fries (p4)
  { id: 'rec-4', shop_id: 'shop-demo', product_id: 'p4', ingredient_id: 'ing-6', ingredient_name: 'Potato Fries', unit: 'g', quantity_required: 200 },
  // Iced Coffee (p5)
  { id: 'rec-5', shop_id: 'shop-demo', product_id: 'p5', ingredient_id: 'ing-4', ingredient_name: 'Coffee Beans', unit: 'g', quantity_required: 18 },
  { id: 'rec-6', shop_id: 'shop-demo', product_id: 'p5', ingredient_id: 'ing-5', ingredient_name: 'Fresh Milk', unit: 'ml', quantity_required: 150 }
];

export const demoIngredientMovements = [];

export const demoTables = [
  { id: 'tab-1', shop_id: 'shop-demo', table_number: 'Table 1', capacity: 2, status: 'vacant', active_sale_id: null },
  { id: 'tab-2', shop_id: 'shop-demo', table_number: 'Table 2', capacity: 4, status: 'vacant', active_sale_id: null },
  { id: 'tab-3', shop_id: 'shop-demo', table_number: 'Table 3', capacity: 4, status: 'vacant', active_sale_id: null },
  { id: 'tab-4', shop_id: 'shop-demo', table_number: 'Table 4', capacity: 4, status: 'ordered', active_sale_id: 'sale-demo-1' },
  { id: 'tab-5', shop_id: 'shop-demo', table_number: 'Table 5', capacity: 6, status: 'vacant', active_sale_id: null },
  { id: 'tab-6', shop_id: 'shop-demo', table_number: 'Table 6', capacity: 2, status: 'vacant', active_sale_id: null },
  { id: 'tab-7', shop_id: 'shop-demo', table_number: 'Table 7', capacity: 4, status: 'vacant', active_sale_id: null },
  { id: 'tab-8', shop_id: 'shop-demo', table_number: 'Table 8', capacity: 4, status: 'vacant', active_sale_id: null },
  { id: 'tab-9', shop_id: 'shop-demo', table_number: 'Table 9', capacity: 6, status: 'vacant', active_sale_id: null },
  { id: 'tab-10', shop_id: 'shop-demo', table_number: 'Table 10', capacity: 8, status: 'vacant', active_sale_id: null },
  { id: 'tab-11', shop_id: 'shop-demo', table_number: 'Balcony 1', capacity: 4, status: 'vacant', active_sale_id: null },
  { id: 'tab-12', shop_id: 'shop-demo', table_number: 'Balcony 2', capacity: 4, status: 'vacant', active_sale_id: null },
  { id: 'tab-13', shop_id: 'shop-demo', table_number: 'VIP Lounge', capacity: 10, status: 'vacant', active_sale_id: null }
];

export let demoModifiers = [
  {
    id: 'mod-1',
    shop_id: 'shop-demo',
    product_id: 'p5', // Iced Coffee
    name: 'Milk Choice',
    type: 'single',
    required: true,
    options: [
      { id: 'opt-milk-whole', name: 'Fresh Milk', price: 0, ingredient_id: 'ing-5', ingredient_qty: 150 },
      { id: 'opt-milk-oat', name: 'Oat Milk (+150 LKR)', price: 150, ingredient_id: null, ingredient_qty: 0 }
    ],
    active: true
  },
  {
    id: 'mod-2',
    shop_id: 'shop-demo',
    product_id: 'p5', // Iced Coffee
    name: 'Espresso Boost',
    type: 'multiple',
    required: false,
    options: [
      { id: 'opt-extra-shot', name: 'Extra Espresso Shot (+120 LKR)', price: 120, ingredient_id: 'ing-4', ingredient_qty: 18 }
    ],
    active: true
  },
  {
    id: 'mod-3',
    shop_id: 'shop-demo',
    product_id: 'p1', // Chicken Burger
    name: 'Burger Add-Ons',
    type: 'multiple',
    required: false,
    options: [
      { id: 'opt-cheese', name: 'Extra Cheese Slice (+80 LKR)', price: 80, ingredient_id: 'ing-3', ingredient_qty: 1 },
      { id: 'opt-patty', name: 'Extra Chicken Patty (+350 LKR)', price: 350, ingredient_id: 'ing-1', ingredient_qty: 1 }
    ],
    active: true
  }
];

export function setDemoModifiers(mods) {
  demoModifiers = mods;
}

export let demoAuditLogs = [
  {
    id: 'audit-demo-1',
    shop_id: 'shop-demo',
    user_id: 'u-cashier',
    user_name: 'Cashier One',
    user_role: 'cashier',
    action: 'SHIFT_OPEN',
    category: 'fiscal',
    severity: 'info',
    entity_type: 'shift',
    entity_id: 'shift-1',
    details: {
      userName: 'Cashier One',
      userRole: 'cashier',
      category: 'fiscal',
      severity: 'info',
      openingFloat: 5000,
      notes: 'Morning shift opening float verified'
    },
    created_at: new Date(Date.now() - 3600000 * 5).toISOString()
  },
  {
    id: 'audit-demo-2',
    shop_id: 'shop-demo',
    user_id: 'u-cashier',
    user_name: 'Cashier One',
    user_role: 'cashier',
    action: 'SALE_COMPLETED',
    category: 'sales',
    severity: 'info',
    entity_type: 'sale',
    entity_id: 'sale-demo-1',
    details: {
      userName: 'Cashier One',
      userRole: 'cashier',
      category: 'sales',
      severity: 'info',
      billNumber: 'POS-NILA-1001',
      total: 2250,
      orderType: 'dining',
      tableNumber: 'Table 4',
      paymentMethod: 'cash'
    },
    created_at: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    id: 'audit-demo-3',
    shop_id: 'shop-demo',
    user_id: 'u-manager',
    user_name: 'Store Manager',
    user_role: 'manager',
    action: 'DRAWER_KICK',
    category: 'fiscal',
    severity: 'danger',
    entity_type: 'drawer',
    entity_id: null,
    details: {
      userName: 'Store Manager',
      userRole: 'manager',
      category: 'fiscal',
      severity: 'danger',
      reason: 'Manual cash drawer kick pulse triggered from register UI'
    },
    created_at: new Date(Date.now() - 3600000 * 3).toISOString()
  },
  {
    id: 'audit-demo-4',
    shop_id: 'shop-demo',
    user_id: 'u-owner',
    user_name: 'Demo Owner',
    user_role: 'owner',
    action: 'INGREDIENT_RESTOCK',
    category: 'inventory',
    severity: 'info',
    entity_type: 'ingredient',
    entity_id: 'ing-4',
    details: {
      userName: 'Demo Owner',
      userRole: 'owner',
      category: 'inventory',
      severity: 'info',
      ingredientName: 'Coffee Beans',
      deltaQty: 2000,
      unit: 'g',
      reason: 'purchase'
    },
    created_at: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: 'audit-demo-5',
    shop_id: 'shop-demo',
    user_id: 'u-cashier',
    user_name: 'Cashier One',
    user_role: 'cashier',
    action: 'SALE_COMPLETED',
    category: 'sales',
    severity: 'info',
    entity_type: 'sale',
    entity_id: 'sale-demo-2',
    details: {
      userName: 'Cashier One',
      userRole: 'cashier',
      category: 'sales',
      severity: 'info',
      billNumber: 'POS-NILA-1002',
      total: 1500,
      orderType: 'takeaway',
      paymentMethod: 'card'
    },
    created_at: new Date(Date.now() - 3600000 * 1).toISOString()
  }
];

