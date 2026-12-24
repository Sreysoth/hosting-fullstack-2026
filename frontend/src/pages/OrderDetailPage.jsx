import { useCallback, useEffect, useState } from "react";
import { Button, Descriptions, message, Select, Spin, Table, Tag } from "antd";
import { PrinterOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { getOrder, updateOrder } from "../api/orderApi.js";
import ReceiptPreviewModal from "../components/ReceiptPreviewModal.jsx";

const statuses = ["Pending", "Preparing", "Ready", "Completed", "Cancelled"];
const paymentStatuses = ["Unpaid", "Paid"];

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOrder(await getOrder(id));
    } catch (error) {
      setOrder(null);
      message.error(error.message || "Unable to load order");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const updateFields = async (patch) => {
    setUpdating(true);
    try {
      const updated = await updateOrder(id, {
        user_id: order.user_id,
        table_id: order.table_id,
        subtotal: order.subtotal,
        total_discount: order.total_discount,
        total_amount: order.total_amount,
        status: order.status,
        payment_status: order.payment_status,
        ...patch,
      });
      setOrder(updated.order ?? updated.data?.order ?? updated);
      message.success("Order updated");
    } catch (error) {
      message.error(error.message || "Unable to update order");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div style={{ padding: 80, textAlign: "center" }}><Spin size="large" /></div>;
  if (!order) return <div><p>Order not found.</p><Button onClick={() => navigate(-1)}>Go Back</Button></div>;

  const items = order.order_items ?? order.orderItems ?? [];
  const columns = [
    { title: "Item", dataIndex: ["menu_item", "name"], render: (name, row) => name || row.menuItem?.name || `Menu item ${row.menu_item_id}` },
    { title: "Unit Price", dataIndex: "price", render: (value) => `$${Number(value).toFixed(2)}` },
    { title: "Quantity", dataIndex: "quantity" },
    { title: "Discount", dataIndex: "discount", render: (value) => `$${Number(value || 0).toFixed(2)}` },
    { title: "Subtotal", dataIndex: "subtotal", render: (value) => `$${Number(value || 0).toFixed(2)}` },
  ];

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Button onClick={() => navigate(-1)}>Back</Button>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Order #{order.id}</h1>
          <Tag>{order.status}</Tag>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Button
            icon={<PrinterOutlined />}
            onClick={() => setReceiptOpen(true)}
          >
            Print Receipt
          </Button>
          <Select
            value={order.status}
            disabled={updating}
            onChange={(status) => updateFields({ status })}
            options={statuses.map((status) => ({ value: status, label: status }))}
            style={{ width: 160 }}
          />
        </div>
      </div>
      <Descriptions bordered column={{ xs: 1, sm: 2 }} style={{ marginBottom: 24 }}>
        <Descriptions.Item label="Table">{order.table?.table_number ? `Table ${order.table.table_number}` : `Table ${order.table_id}`}</Descriptions.Item>
        <Descriptions.Item label="Created">{order.created_at ? new Date(order.created_at).toLocaleString() : "—"}</Descriptions.Item>
        <Descriptions.Item label="Payment">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Select
              value={order.payment_status}
              disabled={updating}
              onChange={(payment_status) => updateFields({ payment_status })}
              options={paymentStatuses.map((value) => ({ value, label: value }))}
              style={{ width: 120 }}
            />
            <Select
              value={order.payment?.payment_method || "Cash"}
              disabled={updating}
              onChange={(payment_method) => updateFields({ payment_method })}
              options={["Cash", "ABA", "ACLEDA", "KHQR"].map((value) => ({ value, label: value }))}
              style={{ width: 120 }}
            />
          </div>
        </Descriptions.Item>
      </Descriptions>
      <Table rowKey="id" columns={columns} dataSource={items} pagination={false} />
      <div style={{ textAlign: "right", marginTop: 20, fontSize: 18 }}>
        Subtotal ${Number(order.subtotal || 0).toFixed(2)} · Discount ${Number(order.total_discount || 0).toFixed(2)} · <strong>Total ${Number(order.total_amount || 0).toFixed(2)}</strong>
      </div>
      <ReceiptPreviewModal
        open={receiptOpen}
        order={order}
        onClose={() => setReceiptOpen(false)}
      />
    </div>
  );
}
