import React, { useState } from 'react';
import { Package, Check, Activity, Wallet, Plus, Search, Layers, Sliders, Pencil, Trash2, Tag } from 'lucide-react';
import StatCard from '../components/StatCard.jsx';
import { money } from '../utils/formatters.js';

export default function ProductsPage({
  products,
  categories,
  modifiers = [],
  search,
  setSearch,
  onOpenAddProduct,
  onNavigateToBOM,
  onEditProduct,
  onDeleteProduct
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const visible = products.filter(
    p =>
      p.active !== false &&
      (selectedCategory === 'All' || p.category === selectedCategory) &&
      (p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.code.toLowerCase().includes(search.toLowerCase()) ||
        (p.category && p.category.toLowerCase().includes(search.toLowerCase())))
  );

  const allCategories = ['All', ...new Set(products.map(p => p.category || 'General'))];

  return (
    <>
      <div className="page-heading" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <span className="eyebrow">INVENTORY & MENU</span>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            Products & Items <span style={{ fontSize: '14px', background: '#e0e7ff', color: '#3730a3', padding: '2px 8px', borderRadius: '12px' }}>{products.length}</span>
          </h1>
          <p>Add new products, adjust dining/takeaway prices, or remove items from your menu.</p>
        </div>
        <button
          className="primary-btn"
          onClick={onOpenAddProduct}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            fontSize: '13px',
            fontWeight: 700,
            boxShadow: '0 4px 12px rgba(67, 104, 232, 0.3)'
          }}
        >
          <Plus size={18} /> Add New Product
        </button>
      </div>

      <div className="stat-grid">
        <StatCard icon={Package} label="Total products" value={products.length} />
        <StatCard
          icon={Check}
          label="Active products"
          value={products.filter(p => p.active !== false).length}
        />
        <StatCard
          icon={Activity}
          label="Low stock items"
          value={products.filter(p => p.stock < 10).length}
        />
        <StatCard
          icon={Wallet}
          label="Categories"
          value={Math.max(1, (categories?.length || 1) - 1)}
        />
      </div>

      {/* Category Filter Chips */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', padding: '6px 0 14px', scrollbarWidth: 'none' }}>
        {allCategories.map(cat => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            style={{
              padding: '6px 14px',
              borderRadius: '20px',
              fontSize: '12px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              border: selectedCategory === cat ? '1px solid var(--blue)' : '1px solid #cbd5e1',
              background: selectedCategory === cat ? 'var(--blue)' : '#fff',
              color: selectedCategory === cat ? '#fff' : '#64748b',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="table-card">
        <div className="table-top" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ margin: 0 }}>Menu & Product Catalogue</h3>
            <span style={{ fontSize: '11px', color: '#64748b' }}>
              Showing {visible.length} of {products.length} items
            </span>
          </div>
          <div className="search-box compact" style={{ minWidth: '220px' }}>
            <Search size={16} />
            <input
              placeholder="Search products or code…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* MOBILE CARDS VIEW (Displayed on screens < 800px) */}
        <div className="mobile-product-grid" style={{ padding: '12px', display: 'grid', gap: '10px' }}>
          {visible.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
              No products found matching "{search}"
            </div>
          ) : (
            visible.map(p => (
              <div
                key={p.id}
                className="product-list-card"
                style={{
                  background: '#fff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '8px',
                        background: '#eff6ff',
                        color: 'var(--blue)',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: '16px',
                        fontWeight: 700
                      }}
                    >
                      {p.category === 'Drinks' ? '☕' : p.category === 'Buns' ? '🥯' : p.category === 'Burgers' ? '🍔' : p.category === 'Sandwiches' ? '🥪' : p.name[0]}
                    </div>
                    <div>
                      <strong style={{ fontSize: '14px', color: '#0f172a', display: 'block' }}>{p.name}</strong>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '2px' }}>
                        <span style={{ fontSize: '10px', background: '#f1f5f9', color: '#475569', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                          {p.code}
                        </span>
                        <span style={{ fontSize: '10px', color: '#64748b' }}>{p.category}</span>
                      </div>
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontWeight: 600,
                      background: p.stock < 10 ? '#fee2e2' : '#ecfdf5',
                      color: p.stock < 10 ? '#dc2626' : '#059669'
                    }}
                  >
                    Stock: {p.stock}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '8px 10px', borderRadius: '6px' }}>
                  <div>
                    <small style={{ color: '#64748b', fontSize: '10px', display: 'block' }}>Normal / Dining</small>
                    <strong style={{ fontSize: '13px', color: '#1e293b' }}>{money(p.normal_price)}</strong>
                  </div>
                  <div>
                    <small style={{ color: '#64748b', fontSize: '10px', display: 'block' }}>Takeaway</small>
                    <strong style={{ fontSize: '13px', color: '#0369a1' }}>{money(p.takeaway_price)}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
                  <button
                    type="button"
                    onClick={() => onEditProduct?.(p)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: '1px solid #bfdbfe',
                      background: '#eff6ff',
                      color: '#2563eb',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Pencil size={13} /> Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteProduct?.(p)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: '1px solid #fecdd3',
                      background: '#fff1f2',
                      color: '#e11d48',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* DESKTOP TABLE VIEW */}
        <div className="table-scroll desktop-product-table">
          <table>
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>CODE</th>
                <th>CATEGORY</th>
                <th>TAKEAWAY PRICE</th>
                <th>DINING PRICE</th>
                <th>STOCK</th>
                <th style={{ textAlign: 'center' }}>BOM & MODIFIERS</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(p => {
                const linkedMods = modifiers.filter(m => m.product_id === p.id);

                return (
                  <tr key={p.id}>
                    <td>
                      <div className="table-product">
                        <span className="mini-product">
                          {p.category === 'Drinks' ? '☕' : p.category === 'Buns' ? '🥯' : p.name[0]}
                        </span>
                        <strong>{p.name}</strong>
                      </div>
                    </td>
                    <td><span style={{ fontWeight: 600, color: '#475569' }}>{p.code}</span></td>
                    <td>{p.category}</td>
                    <td><strong style={{ color: '#0369a1' }}>{money(p.takeaway_price)}</strong></td>
                    <td><strong>{money(p.normal_price)}</strong></td>
                    <td>
                      <span className={p.stock < 10 ? 'low-stock' : ''}>
                        {p.stock}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="secondary-btn small"
                        onClick={() => onNavigateToBOM?.(p.id)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', padding: '4px 8px' }}
                      >
                        <Layers size={13} color="var(--blue)" /> Manage BOM & Modifiers
                        {linkedMods.length > 0 && (
                          <span style={{ fontSize: '9px', background: '#dbeafe', color: '#1e40af', padding: '1px 5px', borderRadius: '4px', fontWeight: 'bold' }}>
                            {linkedMods.length} mods
                          </span>
                        )}
                      </button>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onEditProduct?.(p)}
                        title={`Edit ${p.name}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '5px 10px',
                          borderRadius: '6px',
                          border: '1px solid #bfdbfe',
                          background: '#eff6ff',
                          color: '#2563eb',
                          cursor: 'pointer',
                          marginRight: '6px'
                        }}
                      >
                        <Pencil size={13} />
                        <span style={{ fontSize: '11px', fontWeight: 600, marginLeft: '4px' }}>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onDeleteProduct?.(p)}
                        title={`Delete ${p.name}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '5px 10px',
                          borderRadius: '6px',
                          border: '1px solid #fecdd3',
                          background: '#fff1f2',
                          color: '#e11d48',
                          cursor: 'pointer'
                        }}
                      >
                        <Trash2 size={13} />
                        <span style={{ fontSize: '11px', fontWeight: 600, marginLeft: '4px' }}>Delete</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
