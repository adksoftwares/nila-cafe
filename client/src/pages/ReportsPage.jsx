import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Receipt,
  ArrowDownRight,
  Package,
  Calendar,
  Download,
  Filter,
  Layers,
  ShoppingBag,
  TrendingUp,
  FileSpreadsheet
} from 'lucide-react';
import StatCard from '../components/StatCard.jsx';
import { money, exportCSV } from '../utils/formatters.js';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function ReportsPage({ sales = [], products = [], shopInfo = {} }) {
  const activeShop = typeof shopInfo === 'object' && shopInfo !== null
    ? shopInfo
    : { name: 'Nila Cafe', address: 'Kaalikovil Road, Arayampathy, Batticaloa', phone: '077 077 0738' };

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();
  const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');

  const [reportType, setReportType] = useState('daily'); // 'daily' | 'monthly' | 'yearly' | 'custom'
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(`${currentYear}-${currentMonth}`);
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);

  // Filter sales based on selected date criteria
  const filteredSales = useMemo(() => {
    return sales.filter(s => {
      if (s.status === 'voided') return false;
      const saleDate = new Date(s.created_at || Date.now());
      const saleDateStr = saleDate.toISOString().slice(0, 10);
      const saleYearMonth = saleDateStr.slice(0, 7);
      const saleYear = String(saleDate.getFullYear());

      if (reportType === 'daily') {
        return saleDateStr === selectedDate;
      }
      if (reportType === 'monthly') {
        return saleYearMonth === selectedMonth;
      }
      if (reportType === 'yearly') {
        return saleYear === selectedYear;
      }
      if (reportType === 'custom') {
        return saleDateStr >= startDate && saleDateStr <= endDate;
      }
      return true;
    });
  }, [sales, reportType, selectedDate, selectedMonth, selectedYear, startDate, endDate]);

  // Aggregate metrics
  const totalRevenue = useMemo(() => filteredSales.reduce((sum, s) => sum + (Number(s.total) || 0), 0), [filteredSales]);
  const totalDiscounts = useMemo(() => filteredSales.reduce((sum, s) => sum + (Number(s.discount) || 0), 0), [filteredSales]);
  const totalBills = filteredSales.length;
  const avgOrderValue = totalBills > 0 ? totalRevenue / totalBills : 0;

  // Aggregate product breakdown
  const productBreakdown = useMemo(() => {
    const itemMap = {};
    filteredSales.forEach(s => {
      (s.items || []).forEach(item => {
        const key = item.name || item.product_name || 'Item';
        const qty = Number(item.qty || item.quantity || 1);
        const price = Number(item.price || item.unit_price || 0);
        const lineTotal = Number(item.total || item.line_total || price * qty);
        const category = item.category || 'General';

        if (!itemMap[key]) {
          itemMap[key] = {
            name: key,
            code: item.code || item.product_code || '-',
            category,
            quantity: 0,
            revenue: 0,
            unitPrice: price
          };
        }
        itemMap[key].quantity += qty;
        itemMap[key].revenue += lineTotal;
      });
    });
    return Object.values(itemMap).sort((a, b) => b.revenue - a.revenue);
  }, [filteredSales]);

  const totalItemsSold = useMemo(() => productBreakdown.reduce((sum, p) => sum + p.quantity, 0), [productBreakdown]);

  // Aggregate category breakdown
  const categoryBreakdown = useMemo(() => {
    const catMap = {};
    productBreakdown.forEach(item => {
      if (!catMap[item.category]) {
        catMap[item.category] = { category: item.category, quantity: 0, revenue: 0 };
      }
      catMap[item.category].quantity += item.quantity;
      catMap[item.category].revenue += item.revenue;
    });
    return Object.values(catMap).sort((a, b) => b.revenue - a.revenue);
  }, [productBreakdown]);

  // Human readable title of active period
  const periodLabel = useMemo(() => {
    if (reportType === 'daily') return `Daily: ${selectedDate}`;
    if (reportType === 'monthly') return `Monthly: ${selectedMonth}`;
    if (reportType === 'yearly') return `Yearly: ${selectedYear}`;
    return `Custom: ${startDate} to ${endDate}`;
  }, [reportType, selectedDate, selectedMonth, selectedYear, startDate, endDate]);

  // PDF Generation using jsPDF and autoTable
  const handleDownloadPDF = () => {
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      // Brand Header
      doc.setFillColor(23, 33, 29); // Dark green brand
      doc.rect(0, 0, 210, 36, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text(String(activeShop.name || 'NILA CAFE').toUpperCase(), 14, 16);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`${activeShop.address || 'Kaalikovil Road, Arayampathy, Batticaloa'} | Tel: ${activeShop.phone || '077 077 0738'}`, 14, 23);
      doc.text(`Official Sales Performance & Financial Report | Generated: ${new Date().toLocaleString()}`, 14, 30);

      // Report Period Badge
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(`REPORT: ${periodLabel.toUpperCase()}`, 14, 46);

      // KPI Metric Cards (Boxes)
      const startY = 52;
      const boxW = 43;
      const boxH = 20;

      const metrics = [
        { label: 'TOTAL REVENUE', val: money(totalRevenue), color: [16, 185, 129] },
        { label: 'BILLS COMPLETED', val: String(totalBills), color: [59, 130, 246] },
        { label: 'ITEMS SOLD', val: String(totalItemsSold), color: [245, 158, 11] },
        { label: 'AVG BILL VALUE', val: money(avgOrderValue), color: [139, 92, 246] }
      ];

      metrics.forEach((m, idx) => {
        const x = 14 + idx * (boxW + 6);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(x, startY, boxW, boxH, 2, 2, 'FD');

        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(100, 116, 139);
        doc.text(m.label, x + 4, startY + 6);

        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text(m.val, x + 4, startY + 15);
      });

      // Category Summary Table
      let tableY = startY + boxH + 8;
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Category Sales Breakdown', 14, tableY);

      const categoryRows = categoryBreakdown.map(c => [
        c.category,
        String(c.quantity),
        money(c.revenue),
        totalRevenue > 0 ? `${((c.revenue / totalRevenue) * 100).toFixed(1)}%` : '0%'
      ]);

      if (categoryRows.length === 0) {
        categoryRows.push(['No sales recorded in this period', '0', 'LKR 0.00', '0%']);
      }

      autoTable(doc, {
        startY: tableY + 3,
        head: [['Category', 'Quantity Sold', 'Total Revenue (LKR)', 'Share %']],
        body: categoryRows,
        theme: 'striped',
        headStyles: { fillColor: [23, 33, 29], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        styles: { fontSize: 8.5, cellPadding: 3 },
        margin: { left: 14, right: 14 }
      });

      // Detailed Product Table
      const nextY = doc.lastAutoTable.finalY + 10;
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Product Itemized Sales Breakdown', 14, nextY);

      const productRows = productBreakdown.map((p, idx) => [
        String(idx + 1),
        p.name,
        p.category,
        money(p.unitPrice),
        String(p.quantity),
        money(p.revenue),
        totalRevenue > 0 ? `${((p.revenue / totalRevenue) * 100).toFixed(1)}%` : '0%'
      ]);

      if (productRows.length === 0) {
        productRows.push(['-', 'No items sold in this period', '-', '-', '0', 'LKR 0.00', '0%']);
      }

      autoTable(doc, {
        startY: nextY + 3,
        head: [['#', 'Product Name', 'Category', 'Unit Price', 'Qty Sold', 'Total Revenue', 'Share %']],
        body: productRows,
        theme: 'striped',
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        styles: { fontSize: 8.5, cellPadding: 3 },
        margin: { left: 14, right: 14 },
        columnStyles: {
          0: { cellWidth: 10 },
          4: { fontStyle: 'bold', halign: 'center' },
          5: { fontStyle: 'bold', halign: 'right' },
          6: { halign: 'right' }
        }
      });

      // Footer Note
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Nila Cafe POS · Automated Business Report · Page ${i} of ${pageCount}`,
          14,
          doc.internal.pageSize.height - 8
        );
      }

      const safePeriodName = periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
      doc.save(`NilaCafe_Report_${safePeriodName}.pdf`);
    } catch (err) {
      console.error('PDF Generation error:', err);
      alert('Error generating PDF report: ' + err.message);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ANALYTICS & FINANCIAL REPORTS</span>
          <h1>Sales Reports & PDF Export</h1>
          <p>Generate, filter, and download comprehensive daily, monthly, yearly, and custom sales PDF reports.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="secondary-btn"
            onClick={() => exportCSV(filteredSales)}
            disabled={!filteredSales.length}
            title="Export filtered sales to CSV"
          >
            <FileSpreadsheet size={16} /> Export CSV
          </button>
          <button
            className="primary-btn"
            onClick={handleDownloadPDF}
            style={{
              background: '#047857',
              borderColor: '#047857',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 2px 4px rgba(4, 120, 87, 0.2)'
            }}
          >
            <Download size={16} /> Download PDF Report
          </button>
        </div>
      </div>

      {/* Filter Toolbar Card */}
      <div className="table-card" style={{ padding: '16px 20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          {/* Sub-tab Selectors */}
          <div style={{ display: 'flex', gap: 6, background: '#f1f5f9', padding: 4, borderRadius: 8 }}>
            {[
              { id: 'daily', label: 'Daily' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'yearly', label: 'Yearly' },
              { id: 'custom', label: 'Custom Range' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReportType(tab.id)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 6,
                  border: 'none',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: reportType === tab.id ? '#17211d' : 'transparent',
                  color: reportType === tab.id ? '#fff' : '#475569',
                  transition: 'all 0.15s ease'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Date Range Inputs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {reportType === 'daily' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={16} color="#64748b" />
                <label style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Date:</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={e => setSelectedDate(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                    fontWeight: 500
                  }}
                />
              </div>
            )}

            {reportType === 'monthly' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={16} color="#64748b" />
                <label style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Month:</label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={e => setSelectedMonth(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                    fontWeight: 500
                  }}
                />
              </div>
            )}

            {reportType === 'yearly' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={16} color="#64748b" />
                <label style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Year:</label>
                <select
                  value={selectedYear}
                  onChange={e => setSelectedYear(e.target.value)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                    fontWeight: 500
                  }}
                >
                  {[currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map(yr => (
                    <option key={yr} value={String(yr)}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {reportType === 'custom' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Calendar size={16} color="#64748b" />
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>From:</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>To:</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                </div>
              </div>
            )}

            <div style={{ fontSize: 12, color: '#64748b', marginLeft: 4 }}>
              Showing: <strong style={{ color: '#0f172a' }}>{filteredSales.length} bills</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Stat KPI Cards */}
      <div className="stat-grid">
        <StatCard
          icon={Wallet}
          label="Total Revenue"
          value={money(totalRevenue)}
          trend={periodLabel}
        />
        <StatCard
          icon={Receipt}
          label="Completed Bills"
          value={totalBills}
          trend={`${totalItemsSold} items sold`}
        />
        <StatCard
          icon={TrendingUp}
          label="Average Order"
          value={money(avgOrderValue)}
          trend="Per transaction"
        />
        <StatCard
          icon={ArrowDownRight}
          label="Discounts Given"
          value={money(totalDiscounts)}
          trend="Applied discounts"
        />
      </div>

      {/* Grid: Categories and Top Products */}
      <div className="report-grid">
        {/* Category Breakdown */}
        <div className="table-card">
          <div className="table-top">
            <div>
              <h3>Sales by Category</h3>
              <p className="muted" style={{ fontSize: 12 }}>Distribution across Drinks, Buns, Burgers & Sandwiches</p>
            </div>
          </div>

          <div style={{ padding: '10px 18px' }}>
            {categoryBreakdown.map(cat => {
              const pct = totalRevenue > 0 ? ((cat.revenue / totalRevenue) * 100).toFixed(1) : 0;
              return (
                <div key={cat.category} style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: '#1e293b' }}>
                      {cat.category} ({cat.quantity} sold)
                    </span>
                    <span style={{ fontWeight: 700, color: '#047857' }}>
                      {money(cat.revenue)} ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${pct}%`,
                        background: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
                        borderRadius: 4
                      }}
                    />
                  </div>
                </div>
              );
            })}

            {!categoryBreakdown.length && (
              <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8' }}>
                No category data for the selected period.
              </div>
            )}
          </div>
        </div>

        {/* Detailed Itemized Products Table */}
        <div className="table-card">
          <div className="table-top">
            <div>
              <h3>Itemized Products Sold</h3>
              <p className="muted" style={{ fontSize: 12 }}>Detailed ranking by revenue</p>
            </div>
          </div>

          <div className="table-scroll" style={{ maxHeight: 380 }}>
            <table>
              <thead>
                <tr>
                  <th>PRODUCT</th>
                  <th>CATEGORY</th>
                  <th style={{ textAlign: 'right' }}>PRICE</th>
                  <th style={{ textAlign: 'center' }}>QTY</th>
                  <th style={{ textAlign: 'right' }}>TOTAL</th>
                </tr>
              </thead>
              <tbody>
                {productBreakdown.map(item => (
                  <tr key={item.name}>
                    <td>
                      <strong style={{ fontSize: 13 }}>{item.name}</strong>
                    </td>
                    <td>
                      <span className="pill">{item.category}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>{money(item.unitPrice)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span
                        style={{
                          background: '#e0f2fe',
                          color: '#0369a1',
                          padding: '2px 8px',
                          borderRadius: 12,
                          fontWeight: 700,
                          fontSize: 12
                        }}
                      >
                        {item.quantity}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <strong>{money(item.revenue)}</strong>
                    </td>
                  </tr>
                ))}
                {!productBreakdown.length && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>
                      No items sold in the selected period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
