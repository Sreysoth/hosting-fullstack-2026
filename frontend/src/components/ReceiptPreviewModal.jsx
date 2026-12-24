import { useEffect, useState } from "react";
import { Button, Modal, Spin, message } from "antd";
import { PrinterOutlined } from "@ant-design/icons";
import { getOrder } from "../api/orderApi.js";
import { RESTAURANT_NAME } from "./BrandLogo.jsx";
import { printOrderReceipt } from "../utils/printReceipt.js";

export default function ReceiptPreviewModal({ open, order, onClose }) {
  const [loadedOrder, setLoadedOrder] = useState(null);
  const [loadingId, setLoadingId] = useState(null);

  const existingItems = order?.order_items ?? order?.orderItems;
  const needsFetch = Boolean(open && order?.id && (!Array.isArray(existingItems) || existingItems.length === 0));

  useEffect(() => {
    if (!needsFetch || !order?.id) return;
    let active = true;

    Promise.resolve()
      .then(() => {
        if (active) setLoadingId(order.id);
        return getOrder(order.id);
      })
      .then((loaded) => {
        if (active) setLoadedOrder(loaded);
      })
      .catch((err) => {
        if (active) {
          message.error(err.message || "Unable to load receipt details");
        }
      })
      .finally(() => {
        if (active) setLoadingId(null);
      });

    return () => {
      active = false;
    };
  }, [needsFetch, order?.id]);

  const activeOrder = loadedOrder?.id === order?.id ? loadedOrder : order;
  const loading = loadingId !== null && loadingId === order?.id;
  const items = activeOrder?.order_items ?? activeOrder?.orderItems ?? [];
  const tableLabel = activeOrder?.table?.table_number
    ? `Table ${activeOrder.table.table_number}`
    : activeOrder?.table_id
      ? `Table ${activeOrder.table_id}`
      : "—";
  const createdAt = activeOrder?.created_at
    ? new Date(activeOrder.created_at).toLocaleString()
    : new Date().toLocaleString();

  const handlePrint = async () => {
    if (!activeOrder) return;
    try {
      await printOrderReceipt(activeOrder);
    } catch (err) {
      message.error(err.message || "Unable to print receipt");
    }
  };

  return (
    <Modal
      title={`Receipt Preview — Order #${activeOrder?.id || ""}`}
      open={open}
      onCancel={onClose}
      width={400}
      footer={[
        <Button key="close" onClick={onClose}>
          Close
        </Button>,
        <Button
          key="print"
          type="primary"
          icon={<PrinterOutlined />}
          disabled={loading || !activeOrder}
          onClick={handlePrint}
        >
          Print Receipt
        </Button>,
      ]}
    >
      {loading ? (
        <div className="py-12 text-center">
          <Spin />
        </div>
      ) : activeOrder ? (
        <div
          style={{
            fontFamily: '"Courier New", Courier, monospace',
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 8,
            padding: "16px 14px",
            color: "#111",
            fontSize: 12,
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 16, fontWeight: "bold", marginBottom: 2 }}>
              {RESTAURANT_NAME}
            </div>
            <div>Official Order Receipt</div>
          </div>

          <div style={{ borderTop: "1px dashed #4b5563", margin: "10px 0" }} />

          <div style={{ display: "grid", gap: 3 }}>
            <div>
              <strong>Order:</strong> #{activeOrder.id}
            </div>
            <div>
              <strong>Date:</strong> {createdAt}
            </div>
            <div>
              <strong>Table:</strong> {tableLabel}
            </div>
            <div>
              <strong>Status:</strong> {activeOrder.status || "—"} (
              {activeOrder.payment_status || "—"})
            </div>
          </div>

          <div style={{ borderTop: "1px dashed #4b5563", margin: "10px 0" }} />

          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #e5e7eb" }}>
                <th style={{ textAlign: "left", padding: "4px 2px" }}>Item</th>
                <th style={{ textAlign: "right", padding: "4px 2px" }}>Qty</th>
                <th style={{ textAlign: "right", padding: "4px 2px" }}>Price</th>
                <th style={{ textAlign: "right", padding: "4px 2px" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {items.length > 0 ? (
                items.map((item, idx) => {
                  const name =
                    item.menu_item?.name ||
                    item.menuItem?.name ||
                    `Item #${item.menu_item_id}`;
                  const qty = Number(item.quantity || 0);
                  const price = Number(item.price || 0);
                  const sub = Number(item.subtotal ?? qty * price);
                  return (
                    <tr key={item.id || idx}>
                      <td style={{ padding: "4px 2px" }}>{name}</td>
                      <td style={{ textAlign: "right", padding: "4px 2px" }}>{qty}</td>
                      <td style={{ textAlign: "right", padding: "4px 2px" }}>
                        ${price.toFixed(2)}
                      </td>
                      <td style={{ textAlign: "right", padding: "4px 2px" }}>
                        ${sub.toFixed(2)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "8px 2px" }}>
                    No items
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div style={{ borderTop: "1px dashed #4b5563", margin: "10px 0" }} />

          <div style={{ display: "grid", gap: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Subtotal</span>
              <span>${Number(activeOrder.subtotal || 0).toFixed(2)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Discount</span>
              <span>${Number(activeOrder.total_discount || 0).toFixed(2)}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 14,
                fontWeight: "bold",
                marginTop: 4,
              }}
            >
              <span>TOTAL</span>
              <span>${Number(activeOrder.total_amount || 0).toFixed(2)}</span>
            </div>
          </div>

          <div style={{ borderTop: "1px dashed #4b5563", margin: "10px 0" }} />
          <div style={{ textAlign: "center" }}>Thank you for dining with us!</div>
        </div>
      ) : null}
    </Modal>
  );
}
