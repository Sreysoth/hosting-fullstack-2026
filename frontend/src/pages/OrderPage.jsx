import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Input, Popconfirm, Select, Space, Table, Tag, message } from "antd";
import { PlusCircleOutlined, PrinterOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { deleteOrder, getOrders } from "../api/orderApi.js";
import ReceiptPreviewModal from "../components/ReceiptPreviewModal.jsx";

const ORDER_STATUSES = ["Pending", "Preparing", "Ready", "Completed", "Cancelled"];

export default function OrderPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [receiptOrder, setReceiptOrder] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getOrders({ limit: 100, sortBy: "id", sortDir: "desc" });
      setOrders(Array.isArray(result?.data) ? result.data : []);
    } catch (error) {
      message.error(error.message || "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadOrders);
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const query = appliedSearch.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = statusFilter === "all" || order.status === statusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;

      const orderId = String(order.id || "");
      const tableNum = order.table?.table_number ? `table ${order.table.table_number}` : "";
      const status = String(order.status || "").toLowerCase();
      const paymentStatus = String(order.payment_status || "").toLowerCase();

      return (
        orderId.includes(query.replace(/^#/, "")) ||
        `#${orderId}`.includes(query) ||
        tableNum.includes(query) ||
        status.includes(query) ||
        paymentStatus.includes(query)
      );
    });
  }, [orders, appliedSearch, statusFilter]);

  const remove = async (id) => {
    try {
      await deleteOrder(id);
      message.success("Order deleted");
      await loadOrders();
    } catch (error) {
      message.error(error.message || "Unable to delete order");
    }
  };

  const columns = [
    {
      title: "Order",
      dataIndex: "id",
      render: (id) => <a onClick={() => navigate(`/orders-group/order/${id}`)}>#{id}</a>,
    },
    {
      title: "Table",
      dataIndex: ["table", "table_number"],
      render: (number) => (number ? `Table ${number}` : "—"),
    },
    {
      title: "Created",
      dataIndex: "created_at",
      render: (date) => (date ? new Date(date).toLocaleString() : "—"),
    },
    {
      title: "Total",
      dataIndex: "total_amount",
      render: (amount) => `$${Number(amount || 0).toFixed(2)}`,
    },
    { title: "Payment", dataIndex: "payment_status", render: (status) => <Tag>{status || "—"}</Tag> },
    {
      title: "Status",
      dataIndex: "status",
      render: (status) => (
        <Tag
          color={
            { Pending: "orange", Preparing: "blue", Ready: "purple", Completed: "green", Cancelled: "red" }[
              status
            ]
          }
        >
          {status}
        </Tag>
      ),
    },
    {
      title: "Actions",
      render: (_, record) => (
        <Space>
          <Button type="link" onClick={() => navigate(`/orders-group/order/${record.id}`)}>
            View
          </Button>
          <Button
            type="link"
            icon={<PrinterOutlined />}
            onClick={() => setReceiptOrder(record)}
          >
            Receipt
          </Button>
          <Popconfirm title="Delete this order?" onConfirm={() => remove(record.id)}>
            <Button type="link" danger>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Orders</h1>
        <Space wrap>
          <Input.Search
            allowClear
            enterButton="Search"
            placeholder="Search order #, table, status"
            value={searchText}
            onChange={(e) => {
              const value = e.target.value;
              setSearchText(value);
              setAppliedSearch(value);
            }}
            onSearch={(value) => {
              setSearchText(value);
              setAppliedSearch(value);
            }}
            style={{ width: 290 }}
          />
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 150 }}
            options={[
              { value: "all", label: "All Statuses" },
              ...ORDER_STATUSES.map((status) => ({ value: status, label: status })),
            ]}
          />
          <Button
            type="primary"
            icon={<PlusCircleOutlined />}
            onClick={() => navigate("/orders-group/order/create")}
          >
            Create Order
          </Button>
        </Space>
      </div>
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={filteredOrders}
        pagination={{ pageSize: 10 }}
      />
      <ReceiptPreviewModal
        open={!!receiptOrder}
        order={receiptOrder}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
