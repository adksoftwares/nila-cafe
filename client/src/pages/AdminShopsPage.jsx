import React, { useState } from 'react';
import { Store, Users, ShieldCheck, Activity, Plus, KeyRound, Eye, EyeOff, Check, Copy, X, Pencil } from 'lucide-react';
import StatCard from '../components/StatCard.jsx';

export default function AdminShopsPage({
  viewMode,
  adminShops,
  setAdminShops,
  api,
  flash,
  apiMode,
  onOpenCreateShop,
  onSetPage
}) {
  const isOverview = viewMode === 'Overview';
  const [showPasswordMap, setShowPasswordMap] = useState({});
  const [copiedMap, setCopiedMap] = useState({});
  
  // Password Edit Modal States
  const [editPasswordShop, setEditPasswordShop] = useState(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);

  // Shop Details Edit Modal States
  const [editDetailsShop, setEditDetailsShop] = useState(null);
  const [detailsForm, setDetailsForm] = useState({
    name: '',
    ownerName: '',
    email: '',
    phone: '',
    address: '',
    active: true
  });
  const [isSubmittingDetails, setIsSubmittingDetails] = useState(false);

  const togglePassword = (shopId) => {
    setShowPasswordMap(prev => ({ ...prev, [shopId]: !prev[shopId] }));
  };

  const handleCopyPassword = (shopId, pwd) => {
    if (!pwd) return;
    navigator.clipboard.writeText(pwd);
    setCopiedMap(prev => ({ ...prev, [shopId]: true }));
    flash && flash('Password copied to clipboard!');
    setTimeout(() => {
      setCopiedMap(prev => ({ ...prev, [shopId]: false }));
    }, 2000);
  };

  const handleOpenPasswordModal = (shop) => {
    const currentPwd = shop.owner_password || shop.password || 'nila_cafe@123';
    setEditPasswordShop(shop);
    setNewPasswordInput(currentPwd);
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    const cleanPwd = newPasswordInput.trim();
    if (!cleanPwd || cleanPwd.length < 4) {
      flash && flash('Password must be at least 4 characters long.');
      return;
    }

    setIsSubmittingPassword(true);
    try {
      if (api) {
        await api(`/admin/shops/${editPasswordShop.id}/password`, {
          method: 'PATCH',
          body: JSON.stringify({ newPassword: cleanPwd })
        });
      }

      if (setAdminShops) {
        setAdminShops(prev => prev.map(s => {
          if (s.id === editPasswordShop.id) {
            return {
              ...s,
              password: cleanPwd,
              owner_password: cleanPwd
            };
          }
          return s;
        }));
      }

      setShowPasswordMap(prev => ({ ...prev, [editPasswordShop.id]: true }));
      flash && flash(`Password for "${editPasswordShop.name}" updated successfully to: ${cleanPwd}`);
      setEditPasswordShop(null);
    } catch (err) {
      flash && flash(err.message || 'Failed to update shop password.');
    } finally {
      setIsSubmittingPassword(false);
    }
  };

  const handleOpenEditDetails = (shop) => {
    setEditDetailsShop(shop);
    setDetailsForm({
      name: shop.name || '',
      ownerName: shop.owner_name || '',
      email: shop.owner_email || shop.email || '',
      phone: shop.phone || '',
      address: shop.address || '',
      active: shop.active !== false
    });
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    if (!detailsForm.name.trim() || !detailsForm.email.trim()) {
      flash && flash('Shop Name and Login Email are required.');
      return;
    }

    setIsSubmittingDetails(true);
    try {
      if (api) {
        await api(`/admin/shops/${editDetailsShop.id}`, {
          method: 'PATCH',
          body: JSON.stringify(detailsForm)
        });
      }

      if (setAdminShops) {
        setAdminShops(prev => prev.map(s => {
          if (s.id === editDetailsShop.id) {
            return {
              ...s,
              name: detailsForm.name.trim(),
              owner_name: detailsForm.ownerName.trim(),
              email: detailsForm.email.trim(),
              owner_email: detailsForm.email.trim(),
              phone: detailsForm.phone.trim(),
              address: detailsForm.address.trim(),
              active: detailsForm.active
            };
          }
          return s;
        }));
      }

      flash && flash(`Shop "${detailsForm.name}" details updated successfully!`);
      setEditDetailsShop(null);
    } catch (err) {
      flash && flash(err.message || 'Failed to update shop details.');
    } finally {
      setIsSubmittingDetails(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PLATFORM ADMINISTRATION</span>
          <h1>{isOverview ? 'Platform Overview' : 'Shop Workspaces'}</h1>
          <p>
            {isOverview
              ? 'Manage your cafe branches, shops, edit details, passwords, and monitor system health.'
              : 'Each branch or shop has its own isolated products, sales, and accounts.'}
          </p>
        </div>
        <button className="primary-btn" onClick={onOpenCreateShop}>
          <Plus size={17} /> Create shop
        </button>
      </div>

      {isOverview && (
        <div className="stat-grid">
          <StatCard
            icon={Store}
            label="Registered shops"
            value={adminShops.length || 1}
          />
          <StatCard
            icon={Users}
            label="Owner accounts"
            value={adminShops.reduce((a, s) => a + Number(s.owners || 1), 0)}
          />
          <StatCard
            icon={ShieldCheck}
            label="Platform status"
            value="Healthy"
          />
          <StatCard
            icon={Activity}
            label="Database Mode"
            value={apiMode === 'connected' ? 'Live DB' : 'Demo'}
          />
        </div>
      )}

      <div className="table-card">
        <div className="table-top">
          <div>
            <h3>{isOverview ? 'Active Workspaces & Credentials' : 'All Shop Workspaces'}</h3>
            <span style={{ fontSize: '11px', color: '#64748b' }}>
              Admin has full control to view passwords, edit credentials, and modify shop profiles anytime.
            </span>
          </div>
          {isOverview && (
            <button className="text-button" onClick={() => onSetPage('Shops')}>
              View all &rarr;
            </button>
          )}
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>SHOP NAME</th>
                <th>OWNER EMAIL / USERNAME</th>
                <th>PHONE</th>
                <th>LOGIN PASSWORD</th>
                <th>STATUS</th>
                <th style={{ textAlign: 'center' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {(adminShops.length
                ? adminShops
                : [
                    {
                      id: 'shop-demo',
                      name: 'Nila Cafe',
                      email: 'owner@counterpoint.local',
                      owner_password: 'nila_cafe@123',
                      phone: '077 077 0738',
                      address: 'Kaalikovil Road, Arayampathy, Batticaloa',
                      active: true
                    }
                  ]
              ).map(s => {
                const isVisible = !!showPasswordMap[s.id];
                const pwd = s.owner_password || s.password || 'nila_cafe@123';
                const isCopied = !!copiedMap[s.id];

                return (
                  <tr key={s.id}>
                    <td>
                      <div className="table-product">
                        <span className="mini-product">
                          <Store size={15} />
                        </span>
                        <div>
                          <strong>{s.name}</strong>
                          {s.address && (
                            <small style={{ display: 'block', fontSize: '11px', color: '#94a3b8' }}>
                              {s.address}
                            </small>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>{s.owner_email || s.email}</td>
                    <td>{s.phone || '—'}</td>
                    <td>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <code
                          style={{
                            background: isVisible ? '#ecfdf5' : '#f1f5f9',
                            color: isVisible ? '#047857' : '#475569',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontWeight: 700,
                            fontSize: '12px',
                            fontFamily: 'monospace',
                            letterSpacing: isVisible ? '0' : '2px',
                            border: isVisible ? '1px solid #a7f3d0' : '1px solid #e2e8f0'
                          }}
                        >
                          {isVisible ? pwd : '••••••••'}
                        </code>
                        <button
                          type="button"
                          className="icon-btn"
                          title={isVisible ? 'Hide password' : 'Show password'}
                          onClick={() => togglePassword(s.id)}
                          style={{ padding: '4px' }}
                        >
                          {isVisible ? <EyeOff size={15} color="#047857" /> : <Eye size={15} color="#64748b" />}
                        </button>
                        {isVisible && (
                          <button
                            type="button"
                            className="icon-btn"
                            title="Copy password"
                            onClick={() => handleCopyPassword(s.id, pwd)}
                            style={{ padding: '4px' }}
                          >
                            {isCopied ? <Check size={14} color="#16a34a" /> : <Copy size={14} color="#64748b" />}
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`pill ${s.active === false ? 'danger' : 'success'}`}>
                        {s.active === false ? 'Inactive' : 'Active'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          className="secondary-btn small"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 10px',
                            fontSize: '11px',
                            fontWeight: 700,
                            borderRadius: '8px'
                          }}
                          onClick={() => handleOpenEditDetails(s)}
                          title="Edit Shop Details"
                        >
                          <Pencil size={12} color="#047857" /> Edit Details
                        </button>
                        <button
                          type="button"
                          className="secondary-btn small"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 10px',
                            fontSize: '11px',
                            fontWeight: 700,
                            borderRadius: '8px'
                          }}
                          onClick={() => handleOpenPasswordModal(s)}
                          title="Change Password"
                        >
                          <KeyRound size={12} color="#2563eb" /> Password
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 1. EDIT SHOP DETAILS MODAL */}
      {editDetailsShop && (
        <div className="modal-backdrop" onClick={() => setEditDetailsShop(null)}>
          <form className="modal" onSubmit={handleSaveDetails} onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className="modal-heading">
              <div>
                <span className="eyebrow" style={{ color: '#047857' }}>ADMIN WORKSPACE SETTINGS</span>
                <h2>Edit Shop Details</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setEditDetailsShop(null)}>
                <X size={19} />
              </button>
            </div>

            <div className="form-grid">
              <div>
                <label>Shop / Business Name *</label>
                <input
                  required
                  value={detailsForm.name}
                  onChange={e => setDetailsForm({ ...detailsForm, name: e.target.value })}
                  placeholder="e.g. Nila Cafe"
                />
              </div>

              <div>
                <label>Owner / Manager Name</label>
                <input
                  value={detailsForm.ownerName}
                  onChange={e => setDetailsForm({ ...detailsForm, ownerName: e.target.value })}
                  placeholder="e.g. John Doe"
                />
              </div>

              <div>
                <label>Login Email / Username *</label>
                <input
                  type="email"
                  required
                  value={detailsForm.email}
                  onChange={e => setDetailsForm({ ...detailsForm, email: e.target.value })}
                  placeholder="owner@nilacafe.com"
                />
              </div>

              <div>
                <label>Phone Number</label>
                <input
                  value={detailsForm.phone}
                  onChange={e => setDetailsForm({ ...detailsForm, phone: e.target.value })}
                  placeholder="077 123 4567"
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label>Shop Street / Address</label>
                <input
                  value={detailsForm.address}
                  onChange={e => setDetailsForm({ ...detailsForm, address: e.target.value })}
                  placeholder="e.g. Kaalikovil Road, Arayampathy, Batticaloa"
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label>Account Status</label>
                <select
                  value={detailsForm.active ? 'active' : 'inactive'}
                  onChange={e => setDetailsForm({ ...detailsForm, active: e.target.value === 'active' })}
                  style={{
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    width: '100%',
                    background: '#fff'
                  }}
                >
                  <option value="active">Active (Shop can operate & login)</option>
                  <option value="inactive">Inactive / Suspended (Access disabled)</option>
                </select>
              </div>
            </div>

            <div className="modal-actions" style={{ marginTop: '20px' }}>
              <button type="button" className="secondary-btn" onClick={() => setEditDetailsShop(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={isSubmittingDetails}>
                {isSubmittingDetails ? 'Saving...' : 'Save Shop Details'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. EDIT PASSWORD MODAL */}
      {editPasswordShop && (
        <div className="modal-backdrop" onClick={() => setEditPasswordShop(null)}>
          <form className="modal" onSubmit={handleSavePassword} onClick={e => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-heading">
              <div>
                <span className="eyebrow" style={{ color: '#047857' }}>ADMIN CREDENTIAL CONTROL</span>
                <h2>Edit Shop Password</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setEditPasswordShop(null)}>
                <X size={19} />
              </button>
            </div>

            <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{editPasswordShop.name}</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                Owner Account: <strong>{editPasswordShop.owner_email || editPasswordShop.email}</strong>
              </div>
              <div style={{ fontSize: '12px', color: '#047857', marginTop: '4px' }}>
                Current Password: <code style={{ fontWeight: 700 }}>{editPasswordShop.owner_password || editPasswordShop.password || 'nila_cafe@123'}</code>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '8px', marginBottom: '20px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>New Password (min 4 characters)</label>
              <input
                type="text"
                required
                minLength={4}
                value={newPasswordInput}
                onChange={e => setNewPasswordInput(e.target.value)}
                placeholder="Enter new password"
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '14px',
                  fontFamily: 'monospace',
                  fontWeight: 600
                }}
                autoFocus
              />
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                The shop owner can log in using this password immediately.
              </span>
            </div>

            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setEditPasswordShop(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={isSubmittingPassword}>
                {isSubmittingPassword ? 'Saving...' : 'Save & Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
