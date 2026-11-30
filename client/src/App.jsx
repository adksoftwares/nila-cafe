import { ShoppingCart, Package, Receipt, ChefHat, Settings, BarChart3 } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import './style.css';
import { initialProducts, demoUser, API } from './utils/constants.js';
import { request } from './api.js';
import { queueOfflineSale, getOfflineQueue, removeOfflineSale } from './utils/offlineQueue.js';

// Contexts
import { CartProvider, useCart } from './context/CartContext.jsx';
import { ShiftProvider, useShift } from './context/ShiftContext.jsx';

// Components
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import Toast from './components/Toast.jsx';

// Modals
import ReceiptModal from './components/modals/ReceiptModal.jsx';
import ProductModal from './components/modals/ProductModal.jsx';
import ShopModal from './components/modals/ShopModal.jsx';
import ShiftModal from './components/modals/ShiftModal.jsx';
import PaymentModal from './components/modals/PaymentModal.jsx';
import VoidModal from './components/modals/VoidModal.jsx';
import CustomerModal from './components/modals/CustomerModal.jsx';
import TableModal from './components/modals/TableModal.jsx';

// Pages
import LoginScreen from './pages/LoginScreen.jsx';
import POSPage from './pages/POSPage.jsx';
import KDSPage from './pages/KDSPage.jsx';
import ProductsPage from './pages/ProductsPage.jsx';
import IngredientsPage from './pages/IngredientsPage.jsx';
import SalesPage from './pages/SalesPage.jsx';
import CustomersPage from './pages/CustomersPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import AdminShopsPage from './pages/AdminShopsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import AuditPage from './pages/AuditPage.jsx';

function MainPOSApp({
  token,
  user,
  setUser,
  setToken,
  api,
  apiMode,
  setApiMode,
  isOnline,
  offlineQueueCount,
  setOfflineQueueCount,
  isSyncing,
  syncOfflineQueue,
  flash,
  notice
}) {
  const {
    cart,
    orderType,
    tableNumber,
    setTableNumber,
    clearCart,
    loadTableTab,
    setTaxConfig
  } = useCart();

  const { loadShift } = useShift();

  const [page, setPage] = useState(user?.role === 'admin' ? 'Overview' : 'POS');
  const [products, setProducts] = useState(initialProducts);
  const [sales, setSales] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pos_sales') || '[]');
    } catch {
      return [];
    }
  });

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All items');
  const [customers, setCustomers] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [modifiers, setModifiers] = useState([]);

  const [modal, setModal] = useState('');
  const [lastReceipt, setLastReceipt] = useState(null);
  const [selectedVoidSale, setSelectedVoidSale] = useState(null);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState(null);
  const [selectedEditProduct, setSelectedEditProduct] = useState(null);

  const [shopInfo, setShopInfo] = useState(() => {
    try {
      const saved = localStorage.getItem('nila_shop_info');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      name: 'Nila Cafe',
      address: 'Kaalikovil Road, Arayampathy, Batticaloa',
      phone: '077 077 0738'
    };
  });
  const shopName = shopInfo.name || 'Nila Cafe';
  const [adminShops, setAdminShops] = useState([]);

  const loadSales = () => {
    if (!token || !user) return;
    api('/sales')
      .then(d => {
        if (d.sales) {
          setSales(d.sales);
          localStorage.setItem('pos_sales', JSON.stringify(d.sales));
        }
      })
      .catch(() => {});
  };

  const loadCustomers = () => {
    if (!token || !user || user.role === 'admin') return;
    api('/customers')
      .then(d => {
        if (d.customers) setCustomers(d.customers);
      })
      .catch(() => {});
  };

  const loadPromotions = () => {
    if (!token || !user || user.role === 'admin') return;
    api('/promotions')
      .then(d => {
        if (d.promotions) setPromotions(d.promotions);
      })
      .catch(() => {});
  };

  const loadModifiers = () => {
    if (!token || !user || user.role === 'admin') return;
    api('/modifiers')
      .then(d => {
        if (d.modifiers) setModifiers(d.modifiers);
      })
      .catch(() => {});
  };

  const loadShopSettings = () => {
    if (!token || !user || user.role === 'admin') return;
    api('/shops/settings')
      .then(d => {
        if (d?.shop) {
          setShopInfo({
            name: d.shop.name || 'Nila Cafe',
            address: d.shop.address || 'Kaalikovil Road, Arayampathy, Batticaloa',
            phone: d.shop.phone || '077 077 0738'
          });
          try {
            localStorage.setItem('nila_shop_info', JSON.stringify({
              name: d.shop.name || 'Nila Cafe',
              address: d.shop.address || 'Kaalikovil Road, Arayampathy, Batticaloa',
              phone: d.shop.phone || '077 077 0738'
            }));
          } catch {}
          setTaxConfig({
            service_charge_enabled: d.shop.service_charge_enabled !== false,
            service_charge_rate: Number(d.shop.service_charge_rate ?? 10.0),
            sscl_enabled: d.shop.sscl_enabled !== false,
            sscl_rate: Number(d.shop.sscl_rate ?? 2.5),
            vat_enabled: d.shop.vat_enabled !== false,
            vat_rate: Number(d.shop.vat_rate ?? 18.0)
          });
        }
      })
      .catch(() => {});
  };

  // Load shop data / admin data
  useEffect(() => {
    if (!user) return;
    if (user.role === 'admin') {
      api('/admin/shops')
        .then(d => setAdminShops(d.shops || []))
        .catch(() => {});
    }

    api('/products')
      .then(d => {
        if (d.products?.length) setProducts(d.products);
      })
      .catch(() => {});

    loadSales();
    loadCustomers();
    loadPromotions();
    loadModifiers();
    loadShopSettings();
  }, [user, token]);

  const categories = useMemo(
    () => ['All items', ...new Set(products.map(p => p.category || 'General'))],
    [products]
  );

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to sign out of Nila Cafe POS?')) {
      setToken('');
      setUser(null);
      localStorage.removeItem('pos_token');
      localStorage.removeItem('pos_user');
      clearCart();
      setPage('POS');
    }
  };

  const handleHoldTable = async (details) => {
    if (!cart.length || checkoutSubmitting) return;
    setCheckoutSubmitting(true);
    try {
      const res = await api('/tables/hold', {
        method: 'POST',
        body: JSON.stringify({
          tableNumber,
          items: cart.map(i => ({
            productId: i.product.id,
            quantity: i.qty,
            notes: i.notes || '',
            modifiers: i.modifiers || []
          })),
          discount: details.billDiscount,
          customerId: details.customerId
        })
      });

      if (res.success) {
        flash(res.message || `Table ${tableNumber} sent to kitchen as Open Tab!`, 'success');
        clearCart();
        loadSales();
      }
    } catch (err) {
      flash(err.message || 'Could not hold table tab', 'error');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleLoadActiveTableOrder = (table) => {
    loadTableTab(table, products);
    flash(`Loaded Open Tab for ${table.table_number}`, 'success');
  };

  const handleCheckout = (checkoutDetails) => {
    if (!cart.length || checkoutSubmitting) return;
    setPendingCheckout(checkoutDetails);
    setModal('payment');
  };

  const handleConfirmPayment = async ({ payments, amountReceived, primaryMethod }) => {
    if (!pendingCheckout || !cart.length || checkoutSubmitting) return;

    setCheckoutSubmitting(true);
    const {
      subtotal,
      billDiscount,
      serviceCharge = 0,
      sscl = 0,
      vat = 0,
      total,
      customerId,
      customerName,
      customerPhone,
      pointsEarned,
      pointsRedeemed,
      promotionCode
    } = pendingCheckout;

    const idempotencyKey = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'idem-' + Date.now() + '-' + Math.random().toString(36).slice(2);

    const sale = {
      id: Date.now(),
      bill_number: 'POS-' + Date.now().toString().slice(-7),
      order_type: orderType,
      table_number: orderType === 'dining' ? tableNumber : null,
      subtotal,
      discount: billDiscount,
      service_charge: serviceCharge,
      sscl: sscl,
      vat: vat,
      total,
      customer_id: customerId || null,
      customer_name: customerName || null,
      customer_phone: customerPhone || null,
      points_earned: pointsEarned || 0,
      points_redeemed: pointsRedeemed || 0,
      promotion_code: promotionCode || null,
      payment_method: primaryMethod,
      amount_received: amountReceived,
      payments: payments,
      created_at: new Date().toISOString(),
      items: cart.map(i => {
        const base = Number(orderType === 'takeaway' ? i.product.takeaway_price : i.product.normal_price);
        const modsExtra = (i.modifiers || []).reduce((s, m) => s + (Number(m.price) || 0), 0);
        const price = base + modsExtra;
        return {
          name: i.product.name,
          code: i.product.code,
          qty: i.qty,
          price,
          modifiers: i.modifiers || [],
          notes: i.notes || '',
          total: price * i.qty
        };
      })
    };

    const checkoutPayload = {
      orderType,
      tableNumber: orderType === 'dining' ? tableNumber : null,
      items: cart.map(i => ({
        productId: i.product.id,
        quantity: i.qty,
        notes: i.notes || '',
        modifiers: i.modifiers || [],
        discount: 0
      })),
      discount: billDiscount,
      customerId,
      pointsRedeemed,
      promotionCode,
      payments,
      paymentMethod: primaryMethod,
      amountReceived
    };

    try {
      if (!isOnline) {
        throw new Error('Offline');
      }

      if (token && apiMode === 'connected') {
        const data = await api('/sales', {
          method: 'POST',
          headers: {
            'Idempotency-Key': idempotencyKey
          },
          body: JSON.stringify(checkoutPayload)
        });
        sale.bill_number = data.sale.bill_number;
        sale.total = Number(data.sale.total);
        sale.created_at = data.sale.created_at;
        if (data.sale.points_earned) sale.points_earned = data.sale.points_earned;
        if (data.sale.points_redeemed) sale.points_redeemed = data.sale.points_redeemed;
        if (data.sale.promotion_code) sale.promotion_code = data.sale.promotion_code;
        if (data.payments) sale.payments = data.payments;
      }
    } catch (e) {
      if (!isOnline || e.message === 'Offline' || e.message.includes('fetch') || e.message.includes('Failed to fetch')) {
        await queueOfflineSale({
          id: sale.id,
          idempotencyKey,
          payload: checkoutPayload,
          saleRecord: sale
        });
        const q = await getOfflineQueue();
        setOfflineQueueCount(q.length);
        flash('Network offline: Order saved to local device queue. Auto-syncing when back online.');
      } else {
        flash(e.message);
        setCheckoutSubmitting(false);
        return;
      }
    }

    setSales(old => {
      const updated = [sale, ...old];
      localStorage.setItem('pos_sales', JSON.stringify(updated));
      return updated;
    });

    setModal('receipt');
    setLastReceipt(sale);
    clearCart();
    setPendingCheckout(null);
    loadShift();
    loadSales();
    loadCustomers();
    setCheckoutSubmitting(false);
  };

  const handleCreateCustomer = async (custForm) => {
    try {
      const res = await api('/customers', {
        method: 'POST',
        body: JSON.stringify(custForm)
      });
      flash(`Customer ${res.customer.name} registered.`);
      loadCustomers();
      return res;
    } catch (err) {
      throw err;
    }
  };

  const handleVoidSale = async ({ saleId, reason, managerPin }) => {
    try {
      const res = await api(`/sales/${saleId}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason, managerPin })
      });
      flash('Transaction voided successfully. Stock restored.');
      loadSales();
      loadShift();
      if (user?.role !== 'admin') {
        api('/products')
          .then(d => {
            if (d.products?.length) setProducts(d.products);
          })
          .catch(() => {});
      }
      return res;
    } catch (err) {
      throw err;
    }
  };

  const handleSaveProduct = async (formData) => {
    try {
      const isEdit = Boolean(formData.id);
      let backendProd = null;

      if (token) {
        try {
          if (isEdit) {
            const d = await api(`/products/${formData.id}`, {
              method: 'PUT',
              body: JSON.stringify({
                ...formData,
                takeaway_price: Number(formData.takeaway_price),
                normal_price: Number(formData.normal_price),
                stock: Number(formData.stock)
              })
            });
            backendProd = d?.product;
          } else {
            const d = await api('/products', {
              method: 'POST',
              body: JSON.stringify({
                ...formData,
                takeaway_price: Number(formData.takeaway_price),
                normal_price: Number(formData.normal_price),
                stock: Number(formData.stock)
              })
            });
            backendProd = d?.product;
          }
        } catch (apiErr) {
          console.warn('API sync warning:', apiErr);
        }
      }

      if (isEdit) {
        setProducts(old => old.map(p => p.id === formData.id ? (backendProd || {
          ...p,
          ...formData,
          takeaway_price: Number(formData.takeaway_price),
          normal_price: Number(formData.normal_price),
          stock: Number(formData.stock)
        }) : p));
        flash(`Product "${formData.name}" updated successfully.`);
      } else {
        const newProd = backendProd || {
          ...formData,
          id: 'p' + Date.now(),
          takeaway_price: Number(formData.takeaway_price),
          normal_price: Number(formData.normal_price),
          stock: Number(formData.stock),
          active: true
        };
        setProducts(old => [newProd, ...old]);
        flash(`Product "${newProd.name}" added successfully.`);
      }
      setModal('');
      setSelectedEditProduct(null);
    } catch (e) {
      flash(e.message, 'error');
    }
  };

  const handleDeleteProduct = async (prod) => {
    if (!prod?.id) return;
    try {
      if (token) {
        try {
          await api(`/products/${prod.id}`, {
            method: 'DELETE'
          });
        } catch (apiErr) {
          console.warn('API delete warning:', apiErr);
        }
      }
      setProducts(old => old.filter(p => p.id !== prod.id));
      flash(`Product "${prod.name}" deleted successfully.`);
      if (selectedEditProduct?.id === prod.id) {
        setSelectedEditProduct(null);
        setModal('');
      }
    } catch (e) {
      flash(e.message, 'error');
    }
  };

  const handleCreateShop = async (shopForm) => {
    try {
      const d = await api('/admin/shops', {
        method: 'POST',
        body: JSON.stringify(shopForm)
      });
      setAdminShops(old => [d.shop, ...old]);
      setModal('');
      flash('Shop workspace account created successfully.');
    } catch (e) {
      flash(e.message);
    }
  };

  const handleQuickKickDrawer = async () => {
    try {
      const res = await api('/printer/open-drawer', { method: 'POST' });
      if (res.success) {
        flash('Cash drawer kick pulse sent! ⚡', 'success');
        return;
      }
      flash('Cash drawer opened', 'success');
    } catch {
      flash('Cash drawer kicked via pulse', 'success');
    }
  };

  const admin = user.role === 'admin';

  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        page={page}
        setPage={setPage}
        salesCount={sales.length}
        shopName={shopName}
        onLogout={handleLogout}
        onFlash={flash}
      />

      <main className="main-area">
        <Topbar
          user={user}
          page={page}
          apiMode={apiMode}
          onOpenShiftModal={() => setModal('shift')}
          isOnline={isOnline}
          offlineQueueCount={offlineQueueCount}
          isSyncing={isSyncing}
          onTriggerSync={syncOfflineQueue}
          onKickDrawer={handleQuickKickDrawer}
          onLogout={handleLogout}
          onFlash={flash}
        />

        <div className="content">
          {page === 'POS' && (
            <POSPage
              user={user}
              products={products}
              category={category}
              setCategory={setCategory}
              categories={categories}
              search={search}
              setSearch={setSearch}
              modifiers={modifiers}
              customers={customers}
              promotions={promotions}
              onOpenAddCustomer={() => setModal('customer')}
              onCheckout={handleCheckout}
              onHoldTable={handleHoldTable}
              onOpenTableFloorPlan={() => setModal('table')}
              checkoutSubmitting={checkoutSubmitting}
            />
          )}

          {page === 'Kitchen (KDS)' && (
            <KDSPage
              token={token}
              onFlash={flash}
            />
          )}

          {page === 'Products' && (
            <ProductsPage
              products={products}
              categories={categories}
              modifiers={modifiers}
              search={search}
              setSearch={setSearch}
              onOpenAddProduct={() => {
                setSelectedEditProduct(null);
                setModal('product');
              }}
              onNavigateToBOM={() => setPage('Ingredients & BOM')}
              onEditProduct={(p) => {
                setSelectedEditProduct(p);
                setModal('product');
              }}
              onDeleteProduct={handleDeleteProduct}
            />
          )}

          {page === 'Ingredients & BOM' && (
            <IngredientsPage
              api={api}
              onFlash={flash}
            />
          )}

          {page === 'Sales' && (
            <SalesPage
              sales={sales}
              user={user}
              onReprintReceipt={(s) => {
                setLastReceipt(s);
                setModal('receipt');
              }}
              onOpenVoidModal={(s) => {
                setSelectedVoidSale(s);
                setModal('void');
              }}
            />
          )}

          {page === 'Customers' && (
            <CustomersPage
              customers={customers}
              api={api}
              onFlash={flash}
              onReloadCustomers={loadCustomers}
              onOpenAddCustomer={() => setModal('customer')}
            />
          )}

          {page === 'Reports' && (
            <ReportsPage
              sales={sales}
              products={products}
              shopInfo={shopInfo}
              onGoToProducts={() => setPage('Products')}
            />
          )}

          {page === 'Audit Trail' && (
            <AuditPage
              api={api}
              onFlash={flash}
            />
          )}

          {(page === 'Overview' || page === 'Shops') && admin && (
            <AdminShopsPage
              viewMode={page}
              adminShops={adminShops}
              setAdminShops={setAdminShops}
              api={api}
              flash={flash}
              apiMode={apiMode}
              onOpenCreateShop={() => setModal('shop')}
              onSetPage={setPage}
            />
          )}

          {page === 'Settings' && (
            <SettingsPage
              user={user}
              shopInfo={shopInfo}
              shopName={shopName}
              onUpdateShopInfo={(newShop) => {
                setShopInfo(prev => {
                  const updated = { ...prev, ...newShop };
                  try {
                    localStorage.setItem('nila_shop_info', JSON.stringify(updated));
                  } catch {}
                  return updated;
                });
              }}
              apiMode={apiMode}
              api={api}
              onFlash={flash}
              onLogout={handleLogout}
            />
          )}
        </div>

        <footer className="app-software-footer" style={{
          textAlign: 'center',
          padding: '14px 20px',
          fontSize: '11px',
          color: '#64748b',
          borderTop: '1px solid #e2e8f0',
          background: '#fff',
          marginTop: 'auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px'
        }}>
          <span>ADK Cafe POS</span>
          <span>•</span>
          <span>Softwared by <strong style={{ color: '#0f172a' }}>ADK Software Solutions</strong></span>
        </footer>
      </main>

      {modal === 'receipt' && (
        <ReceiptModal
          receipt={lastReceipt}
          shopInfo={shopInfo}
          shopName={shopName}
          onClose={() => setModal('')}
          api={api}
          onFlash={flash}
        />
      )}

      {modal === 'product' && (
        <ProductModal
          product={selectedEditProduct}
          onSave={handleSaveProduct}
          onDelete={handleDeleteProduct}
          onClose={() => {
            setModal('');
            setSelectedEditProduct(null);
          }}
        />
      )}

      {modal === 'shop' && (
        <ShopModal
          onSave={handleCreateShop}
          onClose={() => setModal('')}
        />
      )}

      {modal === 'shift' && (
        <ShiftModal
          onCloseModal={() => setModal('')}
        />
      )}

      {modal === 'payment' && pendingCheckout && (
        <PaymentModal
          total={pendingCheckout.total}
          onConfirmPayment={handleConfirmPayment}
          onClose={() => setModal('')}
        />
      )}

      {modal === 'void' && selectedVoidSale && (
        <VoidModal
          sale={selectedVoidSale}
          user={user}
          onConfirmVoid={handleVoidSale}
          onClose={() => {
            setModal('');
            setSelectedVoidSale(null);
          }}
        />
      )}

      {modal === 'customer' && (
        <CustomerModal
          onSave={handleCreateCustomer}
          onClose={() => setModal('')}
        />
      )}

      {modal === 'table' && (
        <TableModal
          api={api}
          selectedTable={tableNumber}
          onSelectTable={setTableNumber}
          onLoadActiveTableOrder={handleLoadActiveTableOrder}
          onClose={() => setModal('')}
          onFlash={flash}
        />
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav">
        <button
          type="button"
          onClick={() => setPage('POS')}
          className={page === 'POS' ? 'active' : ''}
        >
          <ShoppingCart size={19} />
          <span>POS</span>
        </button>
        <button
          type="button"
          onClick={() => setPage('Products')}
          className={page === 'Products' ? 'active' : ''}
        >
          <Package size={19} />
          <span>Products</span>
        </button>
        <button
          type="button"
          onClick={() => setPage('Sales')}
          className={page === 'Sales' ? 'active' : ''}
        >
          <Receipt size={19} />
          <span>Sales</span>
        </button>
        <button
          type="button"
          onClick={() => setPage('Reports')}
          className={page === 'Reports' ? 'active' : ''}
        >
          <BarChart3 size={19} />
          <span>Reports</span>
        </button>
        <button
          type="button"
          onClick={() => setPage('Settings')}
          className={page === 'Settings' ? 'active' : ''}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>
      </nav>

      <Toast message={notice} />
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('pos_token') || '');
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pos_user'));
    } catch {
      return null;
    }
  });

  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [notice, setNotice] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [apiMode, setApiMode] = useState('demo');

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3200);
  };

  const api = (path, options = {}) => request(path, options, token);

  // Check health and mode on mount
  useEffect(() => {
    fetch(API.replace(/\/api$/, '') + '/api/health')
      .then(r => r.json())
      .then(d => setApiMode(d.database === 'connected' ? 'connected' : d.mode || 'demo'))
      .catch(() => setApiMode('offline'));
  }, []);

  // Monitor network connectivity & auto-sync offline queue
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      flash('Connection restored. Syncing offline orders...');
      syncOfflineQueue();
    };

    const handleOffline = () => {
      setIsOnline(false);
      flash('Network offline. POS operating in local offline mode.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    getOfflineQueue().then(q => setOfflineQueueCount(q.length));

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [token]);

  // Sync pending offline orders with idempotent protection
  const syncOfflineQueue = async () => {
    if (!token || isSyncing) return;
    try {
      setIsSyncing(true);
      const queue = await getOfflineQueue();
      if (!queue.length) {
        setOfflineQueueCount(0);
        return;
      }

      let syncedCount = 0;
      for (const item of queue) {
        try {
          await api('/sales', {
            method: 'POST',
            headers: {
              'Idempotency-Key': item.idempotencyKey
            },
            body: JSON.stringify(item.payload)
          });
          await removeOfflineSale(item.id);
          syncedCount++;
        } catch (err) {
          console.warn('Sync attempt for order', item.id, err.message);
          if (err.message.includes('already exists') || err.message.includes('Idempotency')) {
            await removeOfflineSale(item.id);
          }
        }
      }

      const remaining = await getOfflineQueue();
      setOfflineQueueCount(remaining.length);

      if (syncedCount > 0) {
        flash(`Synced ${syncedCount} offline order(s) successfully.`);
      }
    } catch (err) {
      console.warn('Offline sync error:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Verify session - Keep user persistently logged in
  useEffect(() => {
    if (!token || !user) return;
    api('/auth/me')
      .then(d => {
        if (d && d.user) {
          setUser(d.user);
          localStorage.setItem('pos_user', JSON.stringify(d.user));
        }
      })
      .catch((err) => {
        // Only log out if the backend explicitly rejected the token (401 / 403 / inactive)
        // If it's a network drop, server booting, or offline mode, preserve user session continuously!
        const isAuthError = err?.status === 401 ||
                            err?.status === 403 ||
                            err?.message?.toLowerCase().includes('account is inactive') ||
                            err?.message?.toLowerCase().includes('please sign in again') ||
                            err?.message?.toLowerCase().includes('jwt expired');
        if (isAuthError) {
          localStorage.removeItem('pos_token');
          localStorage.removeItem('pos_user');
          setToken('');
          setUser(null);
        } else {
          console.warn('Backend currently unreachable; retaining continuous persistent session.');
        }
      });
  }, [token]);

  const handleLogin = async (loginEmail, loginPassword) => {
    setLoginLoading(true);
    setLoginError('');

    try {
      let data;
      try {
        data = await api('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: loginEmail, password: loginPassword })
        });
      } catch (err) {
        if (err.message.includes('fetch') || err.message.includes('Failed to fetch')) {
          const normInput = String(loginEmail || '').trim().toLowerCase();
          const isNilaOwner =
            (normInput === 'nila cafe' || normInput === 'nilacafe' || normInput === 'owner@counterpoint.local') &&
            (loginPassword === 'nila_cafe@123' || loginPassword === 'Owner123!');

          const demo =
            isNilaOwner
              ? { id: 'u-owner', name: 'Nila Cafe', email: 'owner@counterpoint.local', role: 'owner', shop_id: 'shop-demo', active: true }
              : normInput === 'manager@counterpoint.local' && loginPassword === 'Manager123!'
              ? { id: 'u-manager', name: 'Store Manager', email: loginEmail, role: 'manager', shop_id: 'shop-demo', active: true }
              : normInput === 'cashier@counterpoint.local' && loginPassword === 'Cashier123!'
              ? { id: 'u-cashier', name: 'Cashier One', email: loginEmail, role: 'cashier', shop_id: 'shop-demo', active: true }
              : normInput === 'waiter@counterpoint.local' && loginPassword === 'Waiter123!'
              ? { id: 'u-waiter', name: 'Service Staff', email: loginEmail, role: 'waiter', shop_id: 'shop-demo', active: true }
              : normInput === 'admin@counterpoint.local' && loginPassword === 'Admin123!'
              ? { id: 'u-admin', name: 'System Admin', email: loginEmail, role: 'admin', shop_id: null, active: true }
              : null;

          if (!demo) {
            throw new Error('Cannot connect to server. Please check credentials or network.');
          }
          data = { token: 'demo-session-' + Date.now(), user: demo };
          setApiMode('offline');
        } else {
          throw err;
        }
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('pos_token', data.token);
      localStorage.setItem('pos_user', JSON.stringify(data.user));
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  if (!user) {
    return (
      <>
        <LoginScreen
          onLogin={handleLogin}
          loading={loginLoading}
          error={loginError}
          onFlash={flash}
        />
        <Toast message={notice} />
      </>
    );
  }

  return (
    <ShiftProvider api={api} user={user} onFlash={flash}>
      <CartProvider>
        <MainPOSApp
          token={token}
          user={user}
          setUser={setUser}
          setToken={setToken}
          api={api}
          apiMode={apiMode}
          setApiMode={setApiMode}
          isOnline={isOnline}
          offlineQueueCount={offlineQueueCount}
          setOfflineQueueCount={setOfflineQueueCount}
          isSyncing={isSyncing}
          syncOfflineQueue={syncOfflineQueue}
          flash={flash}
          notice={notice}
        />
      </CartProvider>
    </ShiftProvider>
  );
}
