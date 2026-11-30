import React, { useState } from 'react';
import { X, Trash2, Plus, Sparkles } from 'lucide-react';

const COMMON_CATEGORIES = ['Drinks', 'Buns', 'Burgers', 'Sandwiches', 'Sides', 'Bakery', 'Desserts'];

export default function ProductModal({ product = null, onSave, onDelete, onClose }) {
  const isEdit = Boolean(product?.id);

  const [form, setForm] = useState({
    id: product?.id || null,
    code: product?.code || '',
    name: product?.name || '',
    category: product?.category || 'General',
    takeaway_price: product?.takeaway_price != null ? String(product.takeaway_price) : '',
    normal_price: product?.normal_price != null ? String(product.normal_price) : '',
    stock: product?.stock != null ? String(product.stock) : '50'
  });

  const handleNormalPriceChange = (val) => {
    setForm(prev => ({
      ...prev,
      normal_price: val,
      // If takeaway price is currently empty or was identical to previous normal price, sync it
      takeaway_price: (!prev.takeaway_price || prev.takeaway_price === prev.normal_price) ? val : prev.takeaway_price
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const finalTakeawayPrice = form.takeaway_price !== '' ? form.takeaway_price : form.normal_price;
    const finalCode = form.code.trim() || `PRD${Math.floor(100 + Math.random() * 900)}`;

    onSave({
      ...form,
      code: finalCode,
      takeaway_price: finalTakeawayPrice
    });
  };

  const handleDelete = () => {
    if (!product) return;
    if (window.confirm(`Are you sure you want to delete "${product.name}"?`)) {
      onDelete?.(product);
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onSubmit={handleSubmit} onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
        <div className="modal-heading">
          <div>
            <span className="eyebrow">{isEdit ? 'EDIT PRODUCT' : 'NEW PRODUCT'}</span>
            <h2>{isEdit ? 'Edit Product' : 'Add New Product'}</h2>
            <small style={{ color: '#64748b', fontSize: '11px' }}>
              {isEdit ? 'Update product pricing, stock and details' : 'Add item to Nila Cafe menu & POS catalogue'}
            </small>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={19} />
          </button>
        </div>

        <div className="form-grid" style={{ gap: '14px 14px' }}>
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: '#334155' }}>
              Product Code <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              required
              value={form.code}
              onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="e.g. BUN003, TEA002"
              style={{ padding: '8px 12px', fontSize: '13px' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: '#334155' }}>
              Product Name <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              required
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Special Tea, KitKat Roll"
              style={{ padding: '8px 12px', fontSize: '13px' }}
            />
          </div>

          <div style={{ gridColumn: 'span 2' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
              Category
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
              {COMMON_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setForm({ ...form, category: cat })}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '20px',
                    fontSize: '11px',
                    fontWeight: 600,
                    border: form.category === cat ? '1px solid var(--blue)' : '1px solid #cbd5e1',
                    background: form.category === cat ? '#eff6ff' : '#fff',
                    color: form.category === cat ? 'var(--blue)' : '#64748b',
                    cursor: 'pointer'
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
            <input
              value={form.category}
              onChange={e => setForm({ ...form, category: e.target.value })}
              placeholder="Or type custom category..."
              style={{ padding: '8px 12px', fontSize: '13px', width: '100%' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: '#334155' }}>
              Normal / Dining Price (LKR) <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.normal_price}
              onChange={e => handleNormalPriceChange(e.target.value)}
              placeholder="e.g. 150"
              style={{ padding: '8px 12px', fontSize: '13px' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: '#334155' }}>
              Takeaway Price (LKR)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.takeaway_price}
              onChange={e => setForm({ ...form, takeaway_price: e.target.value })}
              placeholder="Same as normal if empty"
              style={{ padding: '8px 12px', fontSize: '13px' }}
            />
            <small style={{ fontSize: '10px', color: '#94a3b8', display: 'block', marginTop: '2px' }}>
              Leave blank to use Normal price
            </small>
          </div>

          <div style={{ gridColumn: 'span 2' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: '#334155' }}>
              Initial Stock Quantity
            </label>
            <input
              type="number"
              min="0"
              required
              value={form.stock}
              onChange={e => setForm({ ...form, stock: e.target.value })}
              placeholder="50"
              style={{ padding: '8px 12px', fontSize: '13px', width: '100%' }}
            />
          </div>
        </div>

        <div className="modal-actions" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: '20px' }}>
          <div>
            {isEdit && onDelete && (
              <button
                type="button"
                onClick={handleDelete}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#fee2e2',
                  border: '1px solid #fca5a5',
                  color: '#dc2626',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={14} /> Delete Product
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="secondary-btn" onClick={onClose} style={{ padding: '8px 16px' }}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" style={{ padding: '8px 18px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              {isEdit ? 'Save Changes' : <><Plus size={15} /> Add Product</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
