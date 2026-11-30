export const API = import.meta.env.VITE_API_URL || '/api';

export const initialProducts = [
  { id: 'p1', code: 'TEA001', name: 'Tea', category: 'Drinks', takeaway_price: 130, normal_price: 100, stock: 100, active: true },
  { id: 'p2', code: 'BUN001', name: 'Round Chocolate Bun (Soft & Gooey)', category: 'Buns', takeaway_price: 200, normal_price: 200, stock: 50, active: true },
  { id: 'p3', code: 'BUN002', name: 'Long Chocolate Bun (With KitKat)', category: 'Buns', takeaway_price: 300, normal_price: 300, stock: 50, active: true },
  { id: 'p4', code: 'BUR001', name: 'Burger (Normal)', category: 'Burgers', takeaway_price: 150, normal_price: 150, stock: 50, active: true },
  { id: 'p5', code: 'BUR002', name: 'Burger (Special)', category: 'Burgers', takeaway_price: 250, normal_price: 250, stock: 50, active: true },
  { id: 'p6', code: 'SAN001', name: 'Sandwich (Normal)', category: 'Sandwiches', takeaway_price: 150, normal_price: 150, stock: 50, active: true },
  { id: 'p7', code: 'SAN002', name: 'Sandwich (Special)', category: 'Sandwiches', takeaway_price: 250, normal_price: 250, stock: 50, active: true }
];

export const demoUser = {
  id: 'u-owner',
  name: 'Demo Owner',
  email: 'owner@counterpoint.local',
  role: 'owner',
  shop_id: 'shop-demo'
};
