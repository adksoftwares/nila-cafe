import React from 'react';
import { Download, Ban, CheckCircle2, AlertOctagon, Printer } from 'lucide-react';
import { money, exportCSV } from '../utils/formatters.js';

export default function SalesPage({ sales = [], onOpenVoidModal, onReprintReceipt, user }) {
  const completedSales = sales.filter(s => s.status !== 'voided');
  const voidedSales = sales.filter(s => s.status === 'voided');

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">TRANSACTIONS & BILLING</span>
          <h1>Orders & Past Bills</h1>
          <p>Every order, payment, and bill saved with complete items breakdown. View and reprint past receipts anytime.</p>
        </div>
        <button
          className="secondary-btn"
          onClick={() => exportCSV(sales)}
          disabled={!sales.length}
        >
          <Download size={16} /> Export CSV
        </button>
      </div>

      <div className="table-card">
        <div className="table-top">
          <div>
            <h3>All Past Transactions & Bills</h3>
            <span className="muted" style={{ display: 'inline-flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
              <span>{completedSales.length} Completed Orders</span>
              <span>·</span>
              <span style={{ color: voidedSales.length ? '#dc2626' : 'inherit' }}>
                {voidedSales.length} Voided
              </span>
            </span>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>BILL NUMBER</th>
                <th>DATE & TIME</th>
                <th>ORDER TYPE</th>
                <th>ITEMS</th>
                <th>STATUS</th>
                <th>DISCOUNT</th>
                <th>TOTAL</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {sales.map(s => {
                const isVoided = s.status === 'voided';
                const itemsCount = s.items?.reduce(
                  (a, x) => a + (x.qty || x.quantity || 0),
                  0
                ) || 0;

                return (
                  <tr key={s.id || s.bill_number} style={{ opacity: isVoided ? 0.75 : 1 }}>
                    <td>
                      <strong style={{ textDecoration: isVoided ? 'line-through' : 'none' }}>
                        {s.bill_number}
                      </strong>
                      {isVoided && s.void_reason && (
                        <div style={{ fontSize: 11, color: '#dc2626', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <AlertOctagon size={12} />
                          <span>Void: {s.void_reason}</span>
                        </div>
                      )}
                    </td>
                    <td>{new Date(s.created_at || Date.now()).toLocaleString()}</td>
                    <td>
                      <span className="pill" style={{ textTransform: 'capitalize' }}>
                        {s.order_type || 'takeaway'}
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          background: '#f1f5f9',
                          padding: '2px 8px',
                          borderRadius: 12,
                          fontWeight: 600,
                          fontSize: 12
                        }}
                      >
                        {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
                      </span>
                    </td>
                    <td>
                      {isVoided ? (
                        <span className="pill" style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca' }}>
                          Voided
                        </span>
                      ) : (
                        <span className="pill" style={{ background: '#dcfce7', color: '#16a34a', border: '1px solid #bbf7d0', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <CheckCircle2 size={12} /> Completed
                        </span>
                      )}
                    </td>
                    <td>{money(s.discount || 0)}</td>
                    <td>
                      {isVoided ? (
                        <s style={{ color: '#94a3b8' }}>{money(s.total)}</s>
                      ) : (
                        <div>
                          <strong>{money(s.total)}</strong>
                          {(s.service_charge > 0 || s.sscl > 0 || s.vat > 0) && (
                            <div style={{ fontSize: '10px', color: '#64748b' }}>
                              Incl. {money((Number(s.service_charge) || 0) + (Number(s.sscl) || 0) + (Number(s.vat) || 0))} tax/sc
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                        <button
                          className="secondary-btn small"
                          onClick={() => onReprintReceipt?.(s)}
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                            color: '#047857',
                            borderColor: '#a7f3d0',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4
                          }}
                          title="View and Reprint Receipt"
                        >
                          <Printer size={13} /> Reprint
                        </button>
                        {!isVoided ? (
                          <button
                            className="secondary-btn small"
                            onClick={() => onOpenVoidModal(s)}
                            style={{
                              padding: '4px 10px',
                              fontSize: 12,
                              color: '#dc2626',
                              borderColor: '#fca5a5',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                            title="Authorize Manager Void"
                          >
                            <Ban size={13} /> Void
                          </button>
                        ) : (
                          <span style={{ fontSize: 12, color: '#64748b', fontStyle: 'italic' }}>
                            Restocked
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!sales.length && (
          <div className="empty-state">
            No sales recorded yet. Complete an order in the POS to see it here.
          </div>
        )}
      </div>
    </>
  );
}
