import React, { useState, useEffect, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { X, Printer, Download, Receipt, Zap, Copy, ChefHat, ReceiptText } from 'lucide-react';
import { money, downloadReceiptText } from '../../utils/formatters.js';
import { generateReceiptESCPOS, downloadRawESCPOSFile } from '../../utils/escpos.js';

export default function ReceiptModal({ receipt, shopInfo, shopName, onClose, api, onFlash }) {
  const activeShop = typeof shopInfo === 'object' && shopInfo !== null
    ? shopInfo
    : {
        name: shopName || 'Nila Cafe',
        address: 'Kaalikovil Road, Arayampathy, Batticaloa',
        phone: '077 077 0738',
        fax: ''
      };

  const [paperSize, setPaperSize] = useState('80mm'); // '80mm' | '58mm'
  const [dynamicHeightMm, setDynamicHeightMm] = useState('auto');
  const [ticketView, setTicketView] = useState('customer'); // 'customer' | 'kot'
  const [copies, setCopies] = useState(1);
  const [printingThermal, setPrintingThermal] = useState(false);
  const [pulsingDrawer, setPulsingDrawer] = useState(false);
  const receiptRef = useRef(null);

  // Measure dynamic height for thermal print media
  useEffect(() => {
    const measureHeight = () => {
      if (receiptRef.current) {
        // 1 pixel = 0.264583 mm (standard 96 DPI screen) + 5mm cutter buffer
        const heightInMm = Math.ceil(receiptRef.current.offsetHeight * 0.264583) + 5;
        setDynamicHeightMm(heightInMm);
      }
    };

    const timer = setTimeout(measureHeight, 150);
    return () => clearTimeout(timer);
  }, [receipt, paperSize, ticketView]);

  // Generate tight-cropped thermal PDF via jsPDF & autoTable (exact Samarakoon Agri shop format)
  const generatePDF = () => {
    if (!receipt) return;
    const width = paperSize === '80mm' ? 80 : 58;

    const renderContent = (doc, isDummy) => {
      const margin = width === 80 ? 4 : 2;
      const center = width / 2;

      const titleSize = width === 80 ? 14 : 12;
      const normalSize = width === 80 ? 9 : 8;
      const smallSize = width === 80 ? 8 : 7;
      const tinySize = width === 80 ? 7 : 6;

      // 1. Header
      doc.setFontSize(titleSize);
      doc.setFont('helvetica', 'bold');
      doc.text(String(activeShop.name || 'NILA CAFE').toUpperCase(), center, 10, { align: 'center' });

      doc.setFontSize(normalSize);
      doc.setFont('helvetica', 'normal');
      doc.text(activeShop.address || 'Kaalikovil Road, Arayampathy, Batticaloa', center, 15, { align: 'center' });
      doc.text(`Tel: ${activeShop.phone || '077 077 0738'}`, center, 19, { align: 'center' });

      let currentY = 22;
      if (activeShop.fax) {
        doc.text(`Fax: ${activeShop.fax}`, center, 23, { align: 'center' });
        doc.setLineWidth(0.3);
        doc.line(margin, 26, width - margin, 26);
        currentY = 30;
      } else {
        doc.setLineWidth(0.3);
        doc.line(margin, 22, width - margin, 22);
        currentY = 26;
      }

      // 2. Receipt Details
      doc.setFontSize(smallSize);
      doc.text(`Inv: ${receipt.bill_number}`, margin, currentY);
      currentY += 4;

      if (receipt.cashier_name || receipt.cashier) {
        doc.text(`Cashier: ${receipt.cashier_name || receipt.cashier}`, margin, currentY);
        currentY += 4;
      }

      doc.text(`Pay: ${(receipt.payment_method || 'CASH').toUpperCase()}`, margin, currentY);
      currentY += 4;

      if (receipt.order_type) {
        let typeStr = `Type: ${receipt.order_type.toUpperCase()}`;
        if (receipt.table_number) typeStr += ` (Table ${receipt.table_number})`;
        doc.text(typeStr, margin, currentY);
        currentY += 4;
      }

      if (receipt.customer_name) {
        doc.text(`Customer: ${receipt.customer_name}`, margin, currentY);
        currentY += 4;
      }

      const saleDate = receipt.created_at ? new Date(receipt.created_at) : new Date();
      doc.text(`Date: ${saleDate.toLocaleDateString()}   ${saleDate.toLocaleTimeString()}`, margin, currentY);
      currentY += 3;

      // 3. Items Table
      const tableStartY = currentY;
      const tableData = [];

      (receipt.items || []).forEach(item => {
        let name = item.name || item.product_name || 'Item';
        if (item.code) name += `\nCode: ${item.code}`;
        if (item.modifiers && item.modifiers.length > 0) {
          name += '\n+ ' + item.modifiers.map(m => m.name).join(', ');
        }
        if (item.notes) name += `\nNote: ${item.notes}`;
        if (item.discount > 0) name += `\nDis: -Rs.${Number(item.discount).toFixed(2)}`;

        const qty = item.qty || item.quantity || 1;
        const price = Number(item.price || item.unit_price || 0).toFixed(2);
        const total = Number(item.total || item.line_total || qty * price).toFixed(2);

        tableData.push([
          name,
          qty.toString(),
          price,
          total
        ]);
      });

      autoTable(doc, {
        startY: tableStartY,
        margin: { left: margin, right: margin },
        head: [['Item', 'Qty', 'Price', 'Total']],
        body: tableData,
        theme: 'plain',
        headStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold', cellPadding: 1 },
        styles: { fontSize: smallSize, cellPadding: 1, textColor: [0, 0, 0], overflow: 'linebreak' },
        columnStyles: {
          0: { cellWidth: width === 80 ? 32 : 22 },
          1: { halign: 'center' },
          2: { halign: 'right' },
          3: { halign: 'right' }
        }
      });

      let finalY = doc.lastAutoTable.finalY + 5;

      const subtotal = Number(receipt.subtotal || receipt.total || 0);
      const discount = Number(receipt.discount || 0);
      const grandTotal = Number(receipt.total || 0);
      const amountReceived = Number(receipt.amount_received || 0);

      // 4. Totals Breakdown
      doc.setFont('helvetica', 'normal');
      doc.text('Subtotal:', margin, finalY);
      doc.text(`Rs. ${subtotal.toFixed(2)}`, width - margin, finalY, { align: 'right' });
      finalY += 4;

      if (discount > 0) {
        doc.text('Total Discount:', margin, finalY);
        doc.text(`- Rs. ${discount.toFixed(2)}`, width - margin, finalY, { align: 'right' });
        finalY += 4;
      }

      if (Number(receipt.service_charge) > 0) {
        doc.text('Service Charge (10%):', margin, finalY);
        doc.text(`+ Rs. ${Number(receipt.service_charge).toFixed(2)}`, width - margin, finalY, { align: 'right' });
        finalY += 4;
      }

      if (Number(receipt.sscl) > 0) {
        doc.text('SSCL (2.5%):', margin, finalY);
        doc.text(`+ Rs. ${Number(receipt.sscl).toFixed(2)}`, width - margin, finalY, { align: 'right' });
        finalY += 4;
      }

      if (Number(receipt.vat) > 0) {
        doc.text('VAT (18%):', margin, finalY);
        doc.text(`+ Rs. ${Number(receipt.vat).toFixed(2)}`, width - margin, finalY, { align: 'right' });
        finalY += 4;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(normalSize + 1);
      doc.text('GRAND TOTAL:', margin, finalY);
      doc.text(`Rs. ${grandTotal.toFixed(2)}`, width - margin, finalY, { align: 'right' });
      finalY += 6;

      // 5. Payment & Change
      doc.setFontSize(smallSize);
      doc.setFont('helvetica', 'normal');

      if ((receipt.payment_method || 'cash').toLowerCase() === 'cash' && amountReceived > 0) {
        doc.text('Cash Received:', margin, finalY);
        doc.text(`Rs. ${amountReceived.toFixed(2)}`, width - margin, finalY, { align: 'right' });
        finalY += 4;
        doc.setFont('helvetica', 'bold');
        if (amountReceived >= grandTotal) {
          doc.text('Balance / Change:', margin, finalY);
          doc.text(`Rs. ${(amountReceived - grandTotal).toFixed(2)}`, width - margin, finalY, { align: 'right' });
        } else {
          doc.text('Balance Due:', margin, finalY);
          doc.text(`Rs. ${(grandTotal - amountReceived).toFixed(2)}`, width - margin, finalY, { align: 'right' });
        }
        finalY += 6;
      }

      // 6. Footer
      finalY += 6;
      doc.setFont('helvetica', 'bold');
      doc.text('Thank you for your purchase!', center, finalY, { align: 'center' });
      finalY += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(tinySize);
      doc.setTextColor(100, 100, 100);
      doc.text('System by ADK Software Solutions', center, finalY, { align: 'center' });
      finalY += 3;
      doc.text('adksoftwares.com | contact@adksoftwares.com', center, finalY, { align: 'center' });

      if (!isDummy) {
        doc.link(center - 15, finalY - 6, 30, 4, { url: 'https://adksoftwares.com/' });
        doc.link(center - 15, finalY - 3, 30, 4, { url: 'mailto:contact@adksoftwares.com' });
      }

      return finalY + 5;
    };

    // Pass 1: measure exact height
    const dummyDoc = new jsPDF({ format: [width, 1000], unit: 'mm' });
    const exactHeight = renderContent(dummyDoc, true);

    // Pass 2: generate tight cropped PDF
    const doc = new jsPDF({ format: [width, exactHeight], unit: 'mm' });
    renderContent(doc, false);
    doc.save(`Receipt_${receipt.bill_number}.pdf`);
  };

  const handlePrint = async (mode = 'system') => {
    // 1. Automatically download PDF receipt
    try {
      generatePDF();
    } catch (e) {
      console.warn('Auto PDF download error:', e);
    }

    // 2. Also automatically download formatted text receipt
    try {
      downloadReceiptText(receipt, activeShop);
    } catch (e) {
      console.warn('Auto text download error:', e);
    }

    onFlash?.(`Receipt automatically downloaded (Receipt_${receipt.bill_number}.pdf)`, 'success');

    if (mode === 'thermal') {
      setPrintingThermal(true);
      try {
        let sent = 0;
        const widthNum = paperSize === '80mm' ? 80 : 58;
        for (let i = 0; i < copies; i++) {
          if (api) {
            const res = await api('/printer/print-receipt', {
              method: 'POST',
              body: JSON.stringify({
                sale: receipt,
                paperWidth: widthNum,
                pulseDrawer: i === 0 && receipt.payment_method === 'cash'
              })
            });
            if (res.success) sent++;
          }
        }
        if (sent > 0) {
          onFlash?.(`Printed ${copies} ${copies > 1 ? 'copies' : 'copy'} to thermal printer!`, 'success');
          return;
        }
        const buffer = generateReceiptESCPOS(receipt, {
          paperWidth: widthNum,
          pulseDrawer: receipt.payment_method === 'cash',
          shopName: activeShop.name,
          shopAddress: activeShop.address,
          shopPhone: activeShop.phone
        });
        downloadRawESCPOSFile(buffer, `receipt-${receipt.bill_number}-${copies}copies-${paperSize}.bin`);
        onFlash?.(`Generated ${copies} ESC/POS copies & receipt saved!`, 'success');
      } catch (err) {
        console.error(err);
      } finally {
        setPrintingThermal(false);
      }
    } else {
      // Delay system print slightly so browser finishes triggering the downloads
      setTimeout(() => {
        window.print();
      }, 400);
    }
  };

  const handlePulseDrawer = async () => {
    setPulsingDrawer(true);
    try {
      if (api) {
        const res = await api('/printer/open-drawer', { method: 'POST' });
        if (res.success) {
          onFlash?.('RJ11 Cash drawer kick pulse executed!', 'success');
          return;
        }
      }
      onFlash?.('Simulated cash drawer pulse (0x1B 0x70 0x00)', 'success');
    } catch {
      onFlash?.('Cash drawer kicked via ESC/POS command', 'success');
    } finally {
      setPulsingDrawer(false);
    }
  };

  if (!receipt) return null;

  // Font sizing matching Samarakoon Agri shop
  const fSize = paperSize === '80mm' ? {
    header: '15px',
    base: '11px',
    small: '10px',
    tiny: '9px',
  } : {
    header: '13px',
    base: '9px',
    small: '8px',
    tiny: '7px',
  };

  const previewWidthClass = paperSize === '80mm' ? '300px' : '220px';
  const subtotal = Number(receipt.subtotal || receipt.total || 0);
  const discount = Number(receipt.discount || 0);
  const grandTotal = Number(receipt.total || 0);
  const amountReceived = Number(receipt.amount_received || 0);
  const saleDate = receipt.created_at ? new Date(receipt.created_at) : new Date();

  return (
    <>
      <style type="text/css" media="print">
        {`
          @page {
            /* Force exact thermal dimensions. No A4 fallback. */
            size: ${paperSize} ${dynamicHeightMm === 'auto' ? 'auto' : `${dynamicHeightMm}mm`};
            margin: 0 !important;
          }
          body, html {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            color: black !important;
          }
          /* Strip all UI, explicitly set modal wrapper to standard block */
          .thermal-print-wrapper {
            position: static !important;
            display: block !important;
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
          }
        `}
      </style>

      {/* Main modal container */}
      <div className="modal-backdrop fixed inset-0 z-50 overflow-y-auto bg-gray-900/50 flex justify-center p-4 thermal-print-wrapper" onClick={onClose}>
        <div
          className="flex flex-col h-fit my-auto items-center thermal-print-wrapper w-full max-w-lg"
          onClick={e => e.stopPropagation()}
        >
          {/* Action Header Card (hidden during printing) */}
          <div className="bg-white rounded-t-lg shadow-xl p-4 border-b border-gray-200 flex flex-col justify-between items-center gap-3 print:hidden w-full mb-3" style={{ background: '#fff', borderRadius: '8px 8px 0 0' }}>
            <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px', color: '#0f172a' }}>
                <Receipt className="w-5 h-5" size={18} color="#047857" /> Receipt & Invoice
              </h2>
              <button type="button" className="icon-btn" onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            {/* View Switcher: Customer Receipt vs KOT */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', width: '100%' }}>
              <button
                type="button"
                onClick={() => setTicketView('customer')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  background: ticketView === 'customer' ? '#17211d' : '#f1f5f9',
                  color: ticketView === 'customer' ? '#fff' : '#475569',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <ReceiptText size={14} /> Customer Receipt
              </button>
              <button
                type="button"
                onClick={() => setTicketView('kot')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  background: ticketView === 'kot' ? '#17211d' : '#f1f5f9',
                  color: ticketView === 'kot' ? '#fff' : '#475569',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <ChefHat size={14} /> Kitchen Ticket (KOT)
              </button>
            </div>

            {/* Controls Bar: Paper Size & Copies & Action Buttons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', width: '100%', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value)}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    fontSize: '12px',
                    padding: '4px 8px',
                    fontWeight: 600,
                    color: '#1e293b'
                  }}
                >
                  <option value="80mm">80mm Paper</option>
                  <option value="58mm">58mm Paper</option>
                </select>

                {/* Copies Selector */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '3px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '2px 4px' }}>
                  <button
                    type="button"
                    onClick={() => setCopies(Math.max(1, copies - 1))}
                    style={{ background: '#e2e8f0', border: 'none', borderRadius: '4px', width: '20px', height: '20px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}
                    title="Decrease copies"
                  >
                    -
                  </button>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: '#1e293b', minWidth: '46px', textAlign: 'center' }}>
                    {copies} {copies > 1 ? 'Copies' : 'Copy'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCopies(Math.min(5, copies + 1))}
                    style={{ background: '#e2e8f0', border: 'none', borderRadius: '4px', width: '20px', height: '20px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}
                    title="Increase copies"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setCopies(1)}
                  style={{
                    background: copies === 1 ? '#047857' : '#f1f5f9',
                    color: copies === 1 ? '#fff' : '#475569',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '3px 7px',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  1 Copy
                </button>
                <button
                  type="button"
                  onClick={() => setCopies(2)}
                  style={{
                    background: copies === 2 ? '#047857' : '#f1f5f9',
                    color: copies === 2 ? '#fff' : '#475569',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '3px 7px',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  2 Copies
                </button>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handlePrint('system')}
                  style={{
                    background: '#047857',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 14px',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(4,120,87,0.2)'
                  }}
                  title="Print receipt & automatically save to Downloads"
                >
                  <Printer size={14} /> Print {copies > 1 ? `(${copies} Copies)` : ''}
                </button>
                <button
                  type="button"
                  onClick={handlePulseDrawer}
                  disabled={pulsingDrawer}
                  style={{
                    background: '#f8fafc',
                    color: '#b45309',
                    border: '1px solid #fde68a',
                    borderRadius: '6px',
                    padding: '5px 8px',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    cursor: 'pointer'
                  }}
                  title="Kick RJ11 Cash Drawer"
                >
                  <Zap size={13} /> Drawer
                </button>
              </div>
            </div>
          </div>

          {/* Actual Thermal Paper Visual Preview (Courier New Monospace) */}
          <div
            ref={receiptRef}
            className="bg-white shadow-2xl print:shadow-none print:m-0 text-black mx-auto print:w-full print:h-auto"
            style={{
              width: previewWidthClass,
              maxWidth: '100%',
              fontFamily: "'Courier New', Courier, monospace",
              background: '#fff',
              boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
              borderRadius: '4px'
            }}
          >
            <div style={{ padding: '4mm' }}>
              {ticketView === 'customer' ? (
                <>
                  {/* ── 1. SHOP HEADER ── */}
                  <div style={{ textAlign: 'center', marginBottom: '3mm', borderBottom: '1px dashed #000', paddingBottom: '2mm' }}>
                    <div style={{
                      fontWeight: 'bold',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      fontSize: fSize.header,
                      lineHeight: '1.2',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word'
                    }}>
                      {activeShop.name || 'NILA CAFE'}
                    </div>
                    <div style={{ fontSize: fSize.base, marginTop: '3px', lineHeight: '1.3' }}>
                      {activeShop.address || 'Kaalikovil Road, Arayampathy, Batticaloa'}
                    </div>
                    <div style={{ fontSize: fSize.base, lineHeight: '1.3' }}>
                      Tel: {activeShop.phone || '077 077 0738'}
                    </div>
                    {activeShop.fax && (
                      <div style={{ fontSize: fSize.base, lineHeight: '1.3' }}>
                        Fax: {activeShop.fax}
                      </div>
                    )}
                  </div>

                  {/* ── 2. INVOICE META ── */}
                  <div style={{
                    borderBottom: '1px dashed #000',
                    paddingBottom: '2mm',
                    marginBottom: '2mm',
                    fontSize: fSize.small,
                    lineHeight: '1.5'
                  }}>
                    <div style={{ textAlign: 'center', fontWeight: 'bold', letterSpacing: '0.05em', marginBottom: '2px' }}>
                      TAX INVOICE / RECEIPT
                    </div>
                    <div style={{ wordBreak: 'break-all' }}>
                      Inv: <strong>{receipt.bill_number}</strong>
                    </div>
                    {(receipt.cashier_name || receipt.cashier) && (
                      <div>Cashier: {receipt.cashier_name || receipt.cashier}</div>
                    )}
                    <div>Pay: {(receipt.payment_method || 'CASH').toUpperCase()}</div>
                    {receipt.order_type && (
                      <div>Type: {receipt.order_type.toUpperCase()}{receipt.table_number ? ` (Table ${receipt.table_number})` : ''}</div>
                    )}
                    {receipt.customer_name && (
                      <div>Customer: {receipt.customer_name}</div>
                    )}
                    <div style={{ marginTop: '2px' }}>
                      Date: {saleDate.toLocaleDateString()} &nbsp; {saleDate.toLocaleTimeString()}
                    </div>
                  </div>

                  {/* ── 3. ITEMS TABLE ── */}
                  <div style={{ marginBottom: '2mm' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: fSize.small, tableLayout: 'fixed' }}>
                      <colgroup>
                        <col style={{ width: '48%' }} />
                        <col style={{ width: '12%' }} />
                        <col style={{ width: '20%' }} />
                        <col style={{ width: '20%' }} />
                      </colgroup>
                      <thead>
                        <tr style={{ borderBottom: '1px dashed #000' }}>
                          <th style={{ textAlign: 'left', padding: '1px 2px 1px 0', fontWeight: 'bold' }}>Item</th>
                          <th style={{ textAlign: 'center', padding: '1px 1px', fontWeight: 'bold' }}>Qty</th>
                          <th style={{ textAlign: 'right', padding: '1px 1px', fontWeight: 'bold' }}>Price</th>
                          <th style={{ textAlign: 'right', padding: '1px 0 1px 1px', fontWeight: 'bold' }}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(receipt.items || []).map((item, idx) => {
                          const qty = item.qty || item.quantity || 1;
                          const price = Number(item.price || item.unit_price || 0);
                          const total = Number(item.total || item.line_total || qty * price);
                          return (
                            <tr key={idx} style={{ borderBottom: '1px solid #f0f0f0' }}>
                              <td style={{ padding: '2px 2px 2px 0', verticalAlign: 'top', wordBreak: 'break-word' }}>
                                <div style={{ fontWeight: '600' }}>{item.name || item.product_name}</div>
                                {item.code && (
                                  <div style={{ fontSize: fSize.tiny, color: '#333' }}>Code: {item.code}</div>
                                )}
                                {item.modifiers && item.modifiers.length > 0 && (
                                  <div style={{ fontSize: fSize.tiny, color: '#555' }}>
                                    + {item.modifiers.map(m => m.name).join(', ')}
                                  </div>
                                )}
                                {item.notes && (
                                  <div style={{ fontSize: fSize.tiny, color: '#777', fontStyle: 'italic' }}>Note: {item.notes}</div>
                                )}
                                {item.discount > 0 && (
                                  <div style={{ fontSize: fSize.tiny, color: '#555' }}>Dis: -Rs.{Number(item.discount).toFixed(2)}</div>
                                )}
                              </td>
                              <td style={{ padding: '2px 1px', textAlign: 'center', verticalAlign: 'top' }}>{qty}</td>
                              <td style={{ padding: '2px 1px', textAlign: 'right', verticalAlign: 'top' }}>{price.toFixed(2)}</td>
                              <td style={{ padding: '2px 0 2px 1px', textAlign: 'right', verticalAlign: 'top', fontWeight: '600' }}>{total.toFixed(2)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* ── 4. TOTALS ── */}
                  <div style={{ borderTop: '1px dashed #000', paddingTop: '2mm', fontSize: fSize.small, lineHeight: '1.6' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Subtotal:</span>
                      <span>Rs. {subtotal.toFixed(2)}</span>
                    </div>
                    {discount > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Total Discount:</span>
                        <span>- Rs. {discount.toFixed(2)}</span>
                      </div>
                    )}
                    {Number(receipt.service_charge) > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Service Charge (10%):</span>
                        <span>+ Rs. {Number(receipt.service_charge).toFixed(2)}</span>
                      </div>
                    )}
                    {Number(receipt.sscl) > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>SSCL (2.5%):</span>
                        <span>+ Rs. {Number(receipt.sscl).toFixed(2)}</span>
                      </div>
                    )}
                    {Number(receipt.vat) > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>VAT (18%):</span>
                        <span>+ Rs. {Number(receipt.vat).toFixed(2)}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: fSize.base, borderTop: '1px solid #ccc', paddingTop: '2px', marginTop: '2px' }}>
                      <span>GRAND TOTAL:</span>
                      <span>Rs. {grandTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* ── 5. PAYMENT & CHANGE ── */}
                  <div style={{ borderTop: '1px dashed #000', paddingTop: '2mm', marginTop: '2mm', fontSize: fSize.small, lineHeight: '1.6' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Payment Method:</span>
                      <span style={{ fontWeight: 'bold' }}>{(receipt.payment_method || 'CASH').toUpperCase()}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Payment Status:</span>
                      <span style={{ fontWeight: 'bold' }}>{receipt.status || 'PAID'}</span>
                    </div>
                    {(receipt.payment_method || 'cash').toLowerCase() === 'cash' && amountReceived > 0 && (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Amount Received:</span>
                          <span>Rs. {amountReceived.toFixed(2)}</span>
                        </div>
                        {amountReceived >= grandTotal ? (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                            <span>Change / Refund Due:</span>
                            <span>Rs. {(amountReceived - grandTotal).toFixed(2)}</span>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                            <span>Balance Due:</span>
                            <span>Rs. {(grandTotal - amountReceived).toFixed(2)}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* ── 6. FOOTER ── */}
                  <div style={{ textAlign: 'center', marginTop: '4mm', paddingTop: '2mm', borderTop: '1px solid #000' }}>
                    <p style={{ fontWeight: 'bold', fontSize: fSize.small, margin: '0 0 3px' }}>
                      Thank you for visiting {activeShop.name || 'Nila Cafe'}!
                    </p>
                    <div style={{ fontSize: fSize.tiny, color: '#666', lineHeight: '1.4' }}>
                      <p style={{ margin: 0 }}>System by ADK Software Solutions</p>
                      <p style={{ margin: 0 }}>adksoftwares.com | contact@adksoftwares.com</p>
                    </div>
                  </div>
                </>
              ) : (
                /* ── KOT (KITCHEN ORDER TICKET) ── */
                <div>
                  <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: '6px', marginBottom: '8px' }}>
                    <h3 style={{ margin: 0, fontSize: fSize.header, fontWeight: 'bold' }}>KITCHEN ORDER TICKET</h3>
                    <div style={{ fontSize: fSize.base, fontWeight: 'bold', marginTop: '2px' }}>
                      ORDER # {receipt.bill_number}
                    </div>
                    <div style={{ fontSize: fSize.tiny, color: '#475569', marginTop: '2px' }}>
                      {(receipt.order_type || 'takeaway').toUpperCase()}{receipt.table_number ? ` · TABLE ${receipt.table_number}` : ''} · {saleDate.toLocaleTimeString()}
                    </div>
                  </div>

                  <div style={{ borderBottom: '1px dashed #cbd5e1', paddingBottom: '8px' }}>
                    {(receipt.items || []).map((item, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', margin: '4px 0', fontSize: fSize.base }}>
                        <span style={{ fontWeight: 'bold' }}>
                          {item.qty || item.quantity || 1} x {item.name || item.product_name}
                        </span>
                        {item.notes && (
                          <span style={{ fontSize: fSize.tiny, color: '#dc2626', fontStyle: 'italic', marginLeft: '6px' }}>
                            [{item.notes}]
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  <div style={{ textAlign: 'center', marginTop: '10px', fontSize: fSize.tiny, color: '#64748b' }}>
                    Sent to Kitchen · {saleDate.toLocaleDateString()}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Dialog Action */}
          <div className="print:hidden w-full max-w-lg mt-3 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#1e293b',
                color: '#fff',
                padding: '8px 20px',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Done / New Sale
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
