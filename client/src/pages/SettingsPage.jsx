import React, { useState, useEffect } from 'react';
import {
  Users,
  User,
  LogOut,
  ShieldCheck,
  Store,
  Printer,
  Usb,
  Wifi,
  Zap,
  Check,
  RefreshCw,
  Save,
  Sliders,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  MapPin,
  Phone,
  FileText,
  Lock
} from 'lucide-react';
import {
  getStoredPrinterConfig,
  saveStoredPrinterConfig,
  isWebUSBSupported,
  isWebSerialSupported,
  pairWebUSBPrinter,
  printDirectWebUSB,
  pairWebSerialPrinter,
  printDirectWebSerial
} from '../utils/printer.js';

export default function SettingsPage({
  user,
  shopInfo = { name: 'Nila Cafe', address: 'Kaalikovil Road, Arayampathy, Batticaloa', phone: '077 077 0738' },
  shopName,
  onUpdateShopInfo,
  apiMode,
  api,
  onFlash,
  onLogout
}) {
  const admin = user.role === 'admin';

  // Active sub-tab
  const [activeTab, setActiveTab] = useState('shop'); // 'shop' | 'password' | 'printer' | 'account'

  // 1. Shop Info State
  const [shopForm, setShopForm] = useState({
    name: shopInfo.name || shopName || 'Nila Cafe',
    address: shopInfo.address || 'Kaalikovil Road, Arayampathy, Batticaloa',
    phone: shopInfo.phone || '077 077 0738'
  });
  const [savingShop, setSavingShop] = useState(false);

  useEffect(() => {
    if (shopInfo) {
      setShopForm({
        name: shopInfo.name || shopName || 'Nila Cafe',
        address: shopInfo.address || 'Kaalikovil Road, Arayampathy, Batticaloa',
        phone: shopInfo.phone || '077 077 0738'
      });
    }
  }, [shopInfo, shopName]);

  const handleSaveShopInfo = async (e) => {
    e.preventDefault();
    if (!shopForm.name.trim()) {
      onFlash?.('Shop name cannot be empty.', 'error');
      return;
    }
    setSavingShop(true);
    try {
      if (api) {
        const res = await api('/shops/settings', {
          method: 'PATCH',
          body: JSON.stringify(shopForm)
        });
        if (res.shop) {
          onUpdateShopInfo?.(res.shop);
        } else {
          onUpdateShopInfo?.(shopForm);
        }
      } else {
        onUpdateShopInfo?.(shopForm);
      }
      onFlash?.('Shop details updated successfully! Receipts will now show new details.', 'success');
    } catch (err) {
      onFlash?.(err.message || 'Failed to update shop details.', 'error');
    } finally {
      setSavingShop(false);
    }
  };

  // 2. Change Password State
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword.length < 4) {
      onFlash?.('New password must be at least 4 characters long.', 'error');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      onFlash?.('New password and confirmation do not match.', 'error');
      return;
    }

    setSavingPwd(true);
    try {
      if (api) {
        const res = await api('/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({
            currentPassword: pwdForm.currentPassword,
            newPassword: pwdForm.newPassword
          })
        });
        onFlash?.(res.message || 'Password changed successfully! Use your new password next time you sign in.', 'success');
        setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      } else {
        onFlash?.('Password updated locally.', 'success');
        setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      onFlash?.(err.message || 'Could not change password.', 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  // 3. Printer Settings State
  const [config, setConfig] = useState(getStoredPrinterConfig);
  const [testingPrint, setTestingPrint] = useState(false);
  const [kickingDrawer, setKickingDrawer] = useState(false);
  const [usbDevice, setUsbDevice] = useState(null);
  const [serialPort, setSerialPort] = useState(null);

  const webUsbAvailable = isWebUSBSupported();
  const webSerialAvailable = isWebSerialSupported();

  const handleConfigChange = (field, value) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  const handleSaveConfig = (e) => {
    e?.preventDefault();
    saveStoredPrinterConfig(config);
    onFlash?.('Hardware printer settings saved successfully.', 'success');
  };

  const handleConnectWebUSB = async () => {
    try {
      const device = await pairWebUSBPrinter();
      setUsbDevice(device);
      onFlash?.(`Paired USB Printer: ${device.productName || 'Thermal POS Printer'}`, 'success');
    } catch (err) {
      if (!err.message?.includes('cancelled') && !err.message?.includes('canceled')) {
        onFlash?.(err.message || 'WebUSB connection failed.', 'error');
      }
    }
  };

  const handleConnectWebSerial = async () => {
    try {
      const port = await pairWebSerialPrinter();
      setSerialPort(port);
      onFlash?.('Connected to Serial/COM Thermal Printer.', 'success');
    } catch (err) {
      if (!err.message?.includes('cancelled') && !err.message?.includes('canceled')) {
        onFlash?.(err.message || 'WebSerial connection failed.', 'error');
      }
    }
  };

  const handleTestPrint = async () => {
    setTestingPrint(true);
    try {
      const res = await api('/printer/test-print', {
        method: 'POST',
        body: JSON.stringify({
          width: config.paperWidth === '58mm' ? 58 : 80,
          pulseDrawer: config.autoDrawerKick,
          printerIp: config.connectionType === 'network' ? config.printerIp : null,
          printerPort: Number(config.printerPort) || 9100
        })
      });

      if (res.success) {
        if (config.connectionType === 'webusb') {
          if (!usbDevice) {
            onFlash?.('Please pair your WebUSB printer first using the button below.', 'warning');
            return;
          }
          await printDirectWebUSB(usbDevice, res.escposBase64);
          onFlash?.('Test receipt printed via direct WebUSB! 🖨️', 'success');
        } else if (config.connectionType === 'webserial') {
          if (!serialPort) {
            onFlash?.('Please pair your Serial/COM port first using the button below.', 'warning');
            return;
          }
          await printDirectWebSerial(serialPort, res.escposBase64);
          onFlash?.('Test receipt printed via Serial/COM port! 🖨️', 'success');
        } else if (res.transmitted) {
          onFlash?.(`Test printout sent to network printer (${config.printerIp}:9100)! 🖨️`, 'success');
        } else {
          onFlash?.('Diagnostic ESC/POS buffer compiled successfully.', 'success');
        }
      }
    } catch (err) {
      onFlash?.(err.message || 'Test print failed.', 'error');
    } finally {
      setTestingPrint(false);
    }
  };

  const handleTestDrawerKick = async () => {
    setKickingDrawer(true);
    try {
      const res = await api('/printer/open-drawer', { method: 'POST' });
      if (res.success) {
        if (config.connectionType === 'webusb' && usbDevice && res.commandHex) {
          const kickBytes = new Uint8Array([0x1B, 0x70, 0x00, 0x19, 0xFA]);
          await printDirectWebUSB(usbDevice, kickBytes);
        }
        onFlash?.('Cash drawer kick pulse sent! ⚡', 'success');
      }
    } catch (err) {
      onFlash?.(err.message || 'Cash drawer kick failed.', 'error');
    } finally {
      setKickingDrawer(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">SYSTEM & PREFERENCES</span>
          <h1>Settings</h1>
          <p>Manage cafe details, receipt branding, security password, and POS hardware.</p>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px', overflowX: 'auto' }}>
        <button
          type="button"
          onClick={() => setActiveTab('shop')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            borderRadius: '8px',
            border: activeTab === 'shop' ? '1px solid var(--blue)' : '1px solid transparent',
            background: activeTab === 'shop' ? '#eff6ff' : 'transparent',
            color: activeTab === 'shop' ? 'var(--blue)' : '#64748b',
            fontWeight: 600,
            fontSize: '13px',
            cursor: 'pointer'
          }}
        >
          <Store size={16} /> Shop Details & Receipts
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('password')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            borderRadius: '8px',
            border: activeTab === 'password' ? '1px solid var(--blue)' : '1px solid transparent',
            background: activeTab === 'password' ? '#eff6ff' : 'transparent',
            color: activeTab === 'password' ? 'var(--blue)' : '#64748b',
            fontWeight: 600,
            fontSize: '13px',
            cursor: 'pointer'
          }}
        >
          <KeyRound size={16} /> Password & Security
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('printer')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            borderRadius: '8px',
            border: activeTab === 'printer' ? '1px solid var(--blue)' : '1px solid transparent',
            background: activeTab === 'printer' ? '#eff6ff' : 'transparent',
            color: activeTab === 'printer' ? 'var(--blue)' : '#64748b',
            fontWeight: 600,
            fontSize: '13px',
            cursor: 'pointer'
          }}
        >
          <Printer size={16} /> Receipt Printer & Drawer
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('account')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            borderRadius: '8px',
            border: activeTab === 'account' ? '1px solid #e11d48' : '1px solid transparent',
            background: activeTab === 'account' ? '#fff1f2' : 'transparent',
            color: activeTab === 'account' ? '#e11d48' : '#64748b',
            fontWeight: 600,
            fontSize: '13px',
            cursor: 'pointer'
          }}
        >
          <LogOut size={16} /> Account & Sign Out
        </button>
      </div>

      {/* ================= TAB 1: SHOP DETAILS & RECEIPT BRANDING ================= */}
      {activeTab === 'shop' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', alignItems: 'start' }}>
          {/* Shop Form Card */}
          <div className="table-card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
              <div style={{ background: '#eff6ff', padding: '10px', borderRadius: '10px', color: 'var(--blue)' }}>
                <Store size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', color: '#0f172a' }}>Cafe & Receipt Information</h3>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  These details will appear on your customer receipts, thermal printouts, and header.
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveShopInfo} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Cafe / Shop Name <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    required
                    type="text"
                    value={shopForm.name}
                    onChange={e => setShopForm({ ...shopForm, name: e.target.value })}
                    placeholder="e.g. Nila Cafe"
                    style={{ width: '100%', padding: '10px 12px', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Cafe Address <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={shopForm.address}
                  onChange={e => setShopForm({ ...shopForm, address: e.target.value })}
                  placeholder="e.g. Kaalikovil Road, Arayampathy, Batticaloa"
                  style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '8px', border: '1px solid #cbd5e1', resize: 'vertical' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Contact Phone Number <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  required
                  type="text"
                  value={shopForm.phone}
                  onChange={e => setShopForm({ ...shopForm, phone: e.target.value })}
                  placeholder="e.g. 077 077 0738"
                  style={{ width: '100%', padding: '10px 12px', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div style={{ paddingTop: '8px' }}>
                <button
                  type="submit"
                  disabled={savingShop}
                  className="primary-btn"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 20px',
                    fontSize: '13px',
                    fontWeight: 700
                  }}
                >
                  <Save size={16} /> {savingShop ? 'Saving...' : 'Save Shop Details'}
                </button>
              </div>
            </form>
          </div>

          {/* Live Receipt Preview Card */}
          <div className="table-card" style={{ padding: '24px', background: '#fafbfc' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <FileText size={18} color="var(--blue)" />
              <h3 style={{ margin: 0, fontSize: '14px', color: '#0f172a' }}>Live Receipt Header Preview</h3>
            </div>
            <small style={{ color: '#64748b', display: 'block', marginBottom: '14px' }}>
              This is how your customer receipt will print out in real-time:
            </small>

            <div
              style={{
                background: '#fff',
                border: '1px dashed #cbd5e1',
                borderRadius: '8px',
                padding: '20px 16px',
                fontFamily: 'monospace',
                fontSize: '12px',
                color: '#1e293b',
                boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                <strong style={{ fontSize: '17px', display: 'block', fontFamily: 'Manrope, sans-serif' }}>
                  {shopForm.name || 'Nila Cafe'}
                </strong>
                <span style={{ fontSize: '11px', color: '#475569', display: 'block', marginTop: '2px' }}>
                  {shopForm.address || 'Kaalikovil Road, Arayampathy, Batticaloa'}
                </span>
                <span style={{ fontSize: '11px', color: '#475569', display: 'block', marginTop: '2px' }}>
                  Tel: {shopForm.phone || '077 077 0738'}
                </span>
              </div>
              <div style={{ borderTop: '1px dashed #cbd5e1', margin: '10px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b' }}>
                <span>BILL: POS-NILA-1001</span>
                <span>TAKEAWAY</span>
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                DATE: {new Date().toLocaleDateString()}
              </div>
              <div style={{ borderTop: '1px dashed #cbd5e1', margin: '10px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                <span>1x Burger (Normal)</span>
                <span>Rs. 150.00</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginTop: '4px' }}>
                <span>1x Tea</span>
                <span>Rs. 130.00</span>
              </div>
              <div style={{ borderTop: '1px dashed #cbd5e1', margin: '10px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '13px' }}>
                <span>TOTAL</span>
                <span>Rs. 280.00</span>
              </div>
              <div style={{ textAlign: 'center', marginTop: '14px', fontSize: '10px', color: '#94a3b8' }}>
                Thank you for visiting {shopForm.name || 'Nila Cafe'}!
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: PASSWORD & SECURITY ================= */}
      {activeTab === 'password' && (
        <div style={{ maxWidth: '560px' }}>
          <div className="table-card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
              <div style={{ background: '#fef2f2', padding: '10px', borderRadius: '10px', color: '#dc2626' }}>
                <KeyRound size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', color: '#0f172a' }}>Change Account Password</h3>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Update your login password. The new password will take effect immediately.
                </span>
              </div>
            </div>

            <form onSubmit={handleSavePassword} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Current Password
                </label>
                <input
                  type="password"
                  value={pwdForm.currentPassword}
                  onChange={e => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  placeholder="Enter current password"
                  style={{ width: '100%', padding: '10px 12px', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  New Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  required
                  type="password"
                  value={pwdForm.newPassword}
                  onChange={e => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  placeholder="Minimum 4 characters"
                  style={{ width: '100%', padding: '10px 12px', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Confirm New Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  required
                  type="password"
                  value={pwdForm.confirmPassword}
                  onChange={e => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                  placeholder="Re-type new password"
                  style={{ width: '100%', padding: '10px 12px', fontSize: '14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div style={{ paddingTop: '8px' }}>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="primary-btn"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 20px',
                    fontSize: '13px',
                    fontWeight: 700
                  }}
                >
                  <Lock size={16} /> {savingPwd ? 'Updating Password...' : 'Update Login Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= TAB 3: PRINTER & HARDWARE ================= */}
      {activeTab === 'printer' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="table-card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: '#eff6ff', padding: '10px', borderRadius: '10px', color: 'var(--blue)' }}>
                  <Printer size={24} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', color: '#0f172a' }}>
                    ESC/POS Thermal Receipt Printer & Cash Drawer
                  </h3>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Supports standard 80mm and 58mm thermal printers with automatic cash drawer kick pulses
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleTestDrawerKick}
                  disabled={kickingDrawer}
                  style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <Zap size={14} color="#d97706" /> {kickingDrawer ? 'Kicking...' : 'Test Drawer Kick'}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleTestPrint}
                  disabled={testingPrint}
                  style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <RefreshCw size={14} className={testingPrint ? 'spin' : ''} />
                  {testingPrint ? 'Printing Test...' : 'Test Print Receipt'}
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={handleSaveConfig}
                  style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <Save size={14} /> Save Printer Settings
                </button>
              </div>
            </div>

            {/* Connection Interface */}
            <div style={{ marginBottom: '18px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '8px', color: '#1e293b' }}>
                Hardware Connection Interface:
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                {[
                  { id: 'network', title: 'Network / LAN Printer', desc: 'TCP Raw Port 9100 over WiFi / Ethernet', icon: Wifi },
                  { id: 'webusb', title: 'Direct WebUSB', desc: webUsbAvailable ? 'Driverless USB connection' : 'Not supported in this browser', icon: Usb, disabled: !webUsbAvailable },
                  { id: 'webserial', title: 'Serial / COM Port', desc: webSerialAvailable ? 'RS-232 / Virtual COM port' : 'Not supported in this browser', icon: Sliders, disabled: !webSerialAvailable },
                  { id: 'browser_dialog', title: 'System Print Dialog', desc: 'Standard browser print preview', icon: Printer }
                ].map(opt => {
                  const isSelected = config.connectionType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={opt.disabled}
                      onClick={() => handleConfigChange('connectionType', opt.id)}
                      style={{
                        textAlign: 'left',
                        padding: '12px',
                        borderRadius: '8px',
                        border: isSelected ? '2px solid var(--blue)' : '1px solid #cbd5e1',
                        background: isSelected ? '#eff6ff' : opt.disabled ? '#f8fafc' : '#fff',
                        opacity: opt.disabled ? 0.6 : 1,
                        cursor: opt.disabled ? 'not-allowed' : 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <opt.icon size={16} color={isSelected ? 'var(--blue)' : '#64748b'} />
                        <strong style={{ fontSize: '13px', color: isSelected ? '#1d4ed8' : '#1e293b' }}>
                          {opt.title}
                        </strong>
                      </div>
                      <small style={{ fontSize: '11px', color: '#64748b' }}>{opt.desc}</small>
                    </button>
                  );
                })}
              </div>
            </div>

            {config.connectionType === 'network' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 'bold', marginBottom: '4px' }}>Printer IP:</label>
                  <input
                    type="text"
                    value={config.printerIp}
                    onChange={e => handleConfigChange('printerIp', e.target.value)}
                    placeholder="192.168.1.200"
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 'bold', marginBottom: '4px' }}>TCP Port:</label>
                  <input
                    type="number"
                    value={config.printerPort}
                    onChange={e => handleConfigChange('printerPort', e.target.value)}
                    placeholder="9100"
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 'bold', marginBottom: '4px' }}>Paper Width:</label>
                  <select
                    value={config.paperWidth}
                    onChange={e => handleConfigChange('paperWidth', e.target.value)}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  >
                    <option value="80mm">80mm (48 Cols)</option>
                    <option value="58mm">58mm (32 Cols)</option>
                  </select>
                </div>
              </div>
            )}

            {config.connectionType === 'webusb' && (
              <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong style={{ fontSize: '13px', display: 'block', color: '#0f172a' }}>
                    {usbDevice ? `Connected: ${usbDevice.productName || 'USB Thermal Printer'}` : 'No WebUSB Device Paired'}
                  </strong>
                  <small style={{ fontSize: '11px', color: '#64748b' }}>Direct USB control without installing vendor drivers.</small>
                </div>
                <button type="button" className="secondary-btn small" onClick={handleConnectWebUSB} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Usb size={14} /> {usbDevice ? 'Re-pair Device' : 'Pair USB Printer'}
                </button>
              </div>
            )}

            {/* Auto Drawer Kick Toggle */}
            <div style={{ paddingTop: '10px', borderTop: '1px solid #e2e8f0' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px' }}>
                <input
                  type="checkbox"
                  checked={config.autoDrawerKick}
                  onChange={e => handleConfigChange('autoDrawerKick', e.target.checked)}
                  style={{ width: '16px', height: '16px' }}
                />
                <span>
                  <strong>Automatically kick cash drawer on cash checkout</strong>
                  <small style={{ display: 'block', color: '#64748b' }}>
                    Sends electrical pulse (0x1B 0x70 0x00) whenever a cash or mixed-cash sale completes
                  </small>
                </span>
              </label>
            </div>
          </div>
        </div>
      )}
      {/* ================= TAB 4: ACCOUNT & LOGOUT ================= */}
      {activeTab === 'account' && (
        <div style={{ maxWidth: '600px' }}>
          <div className="table-card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
              <div style={{ background: '#eff6ff', padding: '12px', borderRadius: '12px', color: 'var(--blue)' }}>
                <User size={24} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', color: '#0f172a' }}>Account & Continuous Session</h3>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Manage active login session and sign out of this device
                </span>
              </div>
            </div>

            {/* Persistent Login Info Banner */}
            <div style={{
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: '10px',
              padding: '14px 16px',
              marginBottom: '20px',
              display: 'flex',
              gap: '12px',
              alignItems: 'flex-start'
            }}>
              <CheckCircle2 size={20} color="#16a34a" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong style={{ fontSize: '13px', color: '#166534', display: 'block' }}>
                  Continuous Sign-in is ACTIVE
                </strong>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#15803d', lineHeight: '1.5' }}>
                  You are continuously signed in on this device. You will stay signed in across browser refreshes, app restarts, and network changes without having to enter your password again.
                </p>
              </div>
            </div>

            {/* Account Details Box */}
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '16px',
              marginBottom: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: '#64748b' }}>Signed in as:</span>
                <strong style={{ color: '#0f172a' }}>{user?.name || 'Nila Cafe'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: '#64748b' }}>Role:</span>
                <span style={{
                  background: '#e0e7ff',
                  color: '#4338ca',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase'
                }}>
                  {user?.role === 'owner' ? 'Cafe Owner' : user?.role || 'Staff'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: '#64748b' }}>Session Duration:</span>
                <span style={{ color: '#059669', fontWeight: 600 }}>Continuous / Persistent</span>
              </div>
            </div>

            {/* Logout Action Button */}
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '18px' }}>
              <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '14px' }}>
                Need to switch accounts or sign out? You can sign back in anytime with your credentials.
              </p>
              <button
                type="button"
                onClick={onLogout}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '12px 22px',
                  borderRadius: '8px',
                  background: '#e11d48',
                  color: '#fff',
                  border: 'none',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(225, 29, 72, 0.25)',
                  transition: 'background 0.15s'
                }}
              >
                <LogOut size={16} /> Sign Out of Nila Cafe
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
