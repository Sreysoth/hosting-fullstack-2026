import { getOrder } from "../api/orderApi.js";
import { RESTAURANT_NAME } from "../components/BrandLogo.jsx";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function printOrderReceipt(orderOrId) {
  const orderId = typeof orderOrId === "object" ? orderOrId?.id : orderOrId;
  if (!orderId) return;

  let order = typeof orderOrId === "object" ? orderOrId : null;
  const existingItems = order?.order_items ?? order?.orderItems;
  if (!Array.isArray(existingItems) || existingItems.length === 0) {
    order = await getOrder(orderId);
  }

  const items = order?.order_items ?? order?.orderItems ?? [];
  const tableLabel = order?.table?.table_number
    ? `Table ${order.table.table_number}`
    : order?.table_id
      ? `Table ${order.table_id}`
      : "—";
  const createdAt = order?.created_at
    ? new Date(order.created_at).toLocaleString()
    : new Date().toLocaleString();

  const rowsHtml = items
    .map((item) => {
      const name = item.menu_item?.name || item.menuItem?.name || `Item #${item.menu_item_id}`;
      const qty = Number(item.quantity || 0);
      const price = Number(item.price || 0).toFixed(2);
      const sub = Number(item.subtotal || qty * Number(item.price || 0)).toFixed(2);
      return `
        <tr>
          <td>${escapeHtml(name)}</td>
          <td class="num">${qty}</td>
          <td class="num">$${price}</td>
          <td class="num">$${sub}</td>
        </tr>
      `;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt #${escapeHtml(order.id)}</title>
  <style>
    body {
      font-family: "Courier New", Courier, monospace;
      width: 300px;
      margin: 0 auto;
      padding: 16px 12px;
      color: #111;
      font-size: 12px;
    }
    .center { text-align: center; }
    .title { font-size: 16px; font-weight: bold; margin-bottom: 4px; }
    .divider { border-top: 1px dashed #333; margin: 10px 0; }
    .meta p { margin: 3px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { padding: 4px 2px; text-align: left; font-size: 12px; }
    th.num, td.num { text-align: right; }
    .totals p { display: flex; justify-content: space-between; margin: 4px 0; }
    .totals .grand { font-size: 14px; font-weight: bold; margin-top: 6px; }
    @media print {
      body { width: 100%; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="center">
    <div class="title">${escapeHtml(RESTAURANT_NAME)}</div>
    <div>Official Order Receipt</div>
  </div>
  <div class="divider"></div>
  <div class="meta">
    <p><strong>Order:</strong> #${escapeHtml(order.id)}</p>
    <p><strong>Date:</strong> ${escapeHtml(createdAt)}</p>
    <p><strong>Table:</strong> ${escapeHtml(tableLabel)}</p>
    <p><strong>Status:</strong> ${escapeHtml(order.status || "—")} (${escapeHtml(order.payment_status || "—")})</p>
  </div>
  <div class="divider"></div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="num">Qty</th>
        <th class="num">Price</th>
        <th class="num">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="4" class="center">No items</td></tr>'}
    </tbody>
  </table>
  <div class="divider"></div>
  <div class="totals">
    <p><span>Subtotal</span><span>$${Number(order.subtotal || 0).toFixed(2)}</span></p>
    <p><span>Discount</span><span>$${Number(order.total_discount || 0).toFixed(2)}</span></p>
    <p class="grand"><span>TOTAL</span><span>$${Number(order.total_amount || 0).toFixed(2)}</span></p>
  </div>
  <div class="divider"></div>
  <div class="center">Thank you for dining with us!</div>
  <script>
    window.onload = function () {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

  const printWin = window.open("", "_blank", "width=420,height=680");
  if (!printWin) {
    throw new Error("Pop-up blocked. Please allow pop-ups to print the receipt.");
  }
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
}
