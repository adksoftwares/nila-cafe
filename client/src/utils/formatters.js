export function money(n) {
  return 'LKR ' + Number(n || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function exportCSV(sales) {
  const rows = [
    ['Bill number', 'Date', 'Order type', 'Subtotal', 'Discount', 'Service Charge', 'SSCL', 'VAT', 'Total'],
    ...sales.map(s => [
      s.bill_number,
      s.created_at,
      s.order_type,
      s.subtotal,
      s.discount,
      s.service_charge || 0,
      s.sscl || 0,
      s.vat || 0,
      s.total
    ])
  ];
  const blob = new Blob(
    [rows.map(r => r.map(v => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(',')).join('\n')],
    { type: 'text/csv;charset=utf-8;' }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `adk-cafe-sales-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Compiles and triggers an automatic browser download of a formatted receipt text file (.txt)
 * Adopted directly from the official Samarakoon Agri shop thermal receipt layout.
 * @param {object} receipt - Completed transaction sale record
 * @param {string|object} [shopParam='Nila Cafe'] - Name or object of the store
 */
export function downloadReceiptText(receipt, shopParam = 'Nila Cafe') {
  if (!receipt) return;
  const divider = '------------------------------------------';
  const doubleDivider = '==========================================';
  const cols = 42;

  const shopName = typeof shopParam === 'object' ? (shopParam.name || 'Nila Cafe') : (shopParam || 'Nila Cafe');
  const shopAddress = typeof shopParam === 'object' ? (shopParam.address || 'Kaalikovil Road, Arayampathy, Batticaloa') : 'Kaalikovil Road, Arayampathy, Batticaloa';
  const shopPhone = typeof shopParam === 'object' ? (shopParam.phone || '077 077 0738') : '077 077 0738';
  const shopFax = typeof shopParam === 'object' ? shopParam.fax : '';

  const centerText = (str) => {
    const s = String(str || '').trim();
    if (s.length >= cols) return s.slice(0, cols);
    const leftPad = Math.floor((cols - s.length) / 2);
    return ' '.repeat(leftPad) + s;
  };

  const saleDate = receipt.created_at ? new Date(receipt.created_at) : new Date();
  const subtotal = Number(receipt.subtotal || receipt.total || 0);
  const discount = Number(receipt.discount || 0);
  const grandTotal = Number(receipt.total || 0);
  const amountReceived = Number(receipt.amount_received || 0);

  const lines = [
    doubleDivider,
    centerText(shopName.toUpperCase()),
    centerText(shopAddress),
    centerText(`Tel: ${shopPhone}`),
    ...(shopFax ? [centerText(`Fax: ${shopFax}`)] : []),
    doubleDivider,
    centerText('TAX INVOICE / RECEIPT'),
    divider,
    `Invoice      : ${receipt.bill_number}`,
    ...(receipt.cashier_name || receipt.cashier ? [`Cashier      : ${receipt.cashier_name || receipt.cashier}`] : []),
    `Payment      : ${(receipt.payment_method || 'CASH').toUpperCase()}`,
    `Order Type   : ${(receipt.order_type || 'takeaway').toUpperCase()}${receipt.table_number ? ' (Table ' + receipt.table_number + ')' : ''}`,
    ...(receipt.customer_name ? [`Customer     : ${receipt.customer_name}${receipt.customer_phone ? ' (' + receipt.customer_phone + ')' : ''}`] : []),
    `Date & Time  : ${saleDate.toLocaleDateString()} ${saleDate.toLocaleTimeString()}`,
    divider,
    'ITEM                    QTY    PRICE     TOTAL',
    divider,
    ...(receipt.items || []).map(item => {
      const name = (item.name || item.product_name || 'Item').padEnd(20).slice(0, 20);
      const qty = String(item.qty || item.quantity || 1).padStart(4);
      const unitPrice = Number(item.price || item.unit_price || 0).toFixed(2).padStart(8);
      const total = Number(item.total || item.line_total || (Number(qty) * Number(unitPrice))).toFixed(2).padStart(9);
      const note = item.notes ? `\n  * Note: ${item.notes}` : '';
      return `${name} ${qty} ${unitPrice} ${total}${note}`;
    }),
    divider,
    `Subtotal                         : Rs. ${subtotal.toFixed(2).padStart(8)}`,
    ...(discount > 0 ? [`Total Discount                   : -Rs. ${discount.toFixed(2).padStart(8)}`] : []),
    ...(Number(receipt.service_charge) > 0 ? [`Service Charge (10%)             : +Rs. ${Number(receipt.service_charge).toFixed(2).padStart(8)}`] : []),
    ...(Number(receipt.sscl) > 0 ? [`SSCL (2.5%)                      : +Rs. ${Number(receipt.sscl).toFixed(2).padStart(8)}`] : []),
    ...(Number(receipt.vat) > 0 ? [`VAT (18%)                        : +Rs. ${Number(receipt.vat).toFixed(2).padStart(8)}`] : []),
    doubleDivider,
    `GRAND TOTAL                      : Rs. ${grandTotal.toFixed(2).padStart(8)}`,
    doubleDivider,
    `Payment Method                   : ${(receipt.payment_method || 'CASH').toUpperCase()}`,
    `Payment Status                   : ${receipt.status || 'PAID'}`,
    ...((receipt.payment_method || 'cash').toLowerCase() === 'cash' && amountReceived > 0 ? [
      `Cash Received                    : Rs. ${amountReceived.toFixed(2).padStart(8)}`,
      amountReceived >= grandTotal
        ? `Change / Refund Due              : Rs. ${(amountReceived - grandTotal).toFixed(2).padStart(8)}`
        : `Balance Due                      : Rs. ${(grandTotal - amountReceived).toFixed(2).padStart(8)}`
    ] : []),
    ...(receipt.points_earned > 0 ? [`Loyalty Points Earned            : +${receipt.points_earned} pts`] : []),
    ...(receipt.points_redeemed > 0 ? [`Loyalty Points Redeemed          : -${receipt.points_redeemed} pts`] : []),
    divider,
    centerText(`Thank you for visiting ${shopName}!`),
    centerText('System by ADK Software Solutions'),
    centerText('adksoftwares.com | contact@adksoftwares.com'),
    doubleDivider,
    '\n'
  ];

  const content = lines.join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `receipt-${receipt.bill_number}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
