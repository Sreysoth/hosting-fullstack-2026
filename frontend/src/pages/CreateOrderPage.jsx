import { useEffect, useMemo, useState } from "react";
import { Button, Form, InputNumber, Select, Space, Table, Typography, message } from "antd";
import { useNavigate } from "react-router";
import { getList } from "../api/client.js";
import { getCategories } from "../api/categoryApi.js";
import { getMenuItems } from "../api/menuApi.js";
import { getTables } from "../api/tableApi.js";
import { getMe } from "../api/userApi.js";
import { createOrder, createOrderItem } from "../api/orderApi.js";

const { Title } = Typography;
export default function CreateOrderPage() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [tables, setTables] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("auth_user") || "null")?.id ?? null;
    } catch {
      return null;
    }
  });
  const [menu, setMenu] = useState([]);
  const [categories, setCategories] = useState([]);
  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    Promise.all([getTables({ limit: 100 }), getMenuItems({ sortBy: "id", sortDir: "asc" }), getCategories()])
      .then(([tableResult, menuResult, categoryResult]) => {
        setTables(getList(tableResult)); setMenu(getList(menuResult)); setCategories(getList(categoryResult));
      }).catch((error) => message.error(error.message || "Unable to load order options"));

    if (!currentUserId && localStorage.getItem("auth_token")) {
      getMe()
        .then((res) => {
          const user = res?.user ?? res?.data ?? res;
          if (user?.id) {
            setCurrentUserId(user.id);
            localStorage.setItem("auth_user", JSON.stringify(user));
          }
        })
        .catch(() => {});
    }
  }, [currentUserId]);
  const categoryNames = useMemo(() => Object.fromEntries(categories.map((category) => [category.id, category.name])), [categories]);
  const addItem = (values) => {
    const item = menu.find((entry) => entry.id === values.menu_item_id);
    if (!item) return;
    setLines((current) => {
      const existing = current.find((line) => line.menu_item_id === item.id);
      return existing ? current.map((line) => line.menu_item_id === item.id ? { ...line, quantity: line.quantity + values.quantity } : line) : [...current, { menu_item_id: item.id, name: item.name, price: Number(item.price), quantity: values.quantity }];
    });
    form.setFieldValue("quantity", 1);
  };
  const subtotal = lines.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const submit = async (values) => {
    if (!lines.length) { message.error("Add at least one menu item"); return; }
    if (!currentUserId) { message.error("Please log in first"); return; }
    setLoading(true);
    try {
      const result = await createOrder({ user_id: currentUserId, table_id: values.table_id, subtotal, total_discount: 0, total_amount: subtotal, status: "Pending", payment_status: "Unpaid" });
      const order = result.order ?? result.data?.order ?? result;
      for (const line of lines) {
        await createOrderItem({ order_id: order.id, menu_item_id: line.menu_item_id, quantity: line.quantity, price: line.price, discount: 0, subtotal: line.price * line.quantity });
      }
      message.success("Order created"); navigate(`/orders-group/order/${order.id}`);
    } catch (error) { message.error(error.message || "Unable to create order"); }
    finally { setLoading(false); }
  };
  const columns = [
    { title: "Item", dataIndex: "name" },
    { title: "Category", render: (_, row) => categoryNames[menu.find((item) => item.id === row.menu_item_id)?.category_id] || "—" },
    { title: "Price", dataIndex: "price", render: (price) => `$${price.toFixed(2)}` },
    { title: "Qty", dataIndex: "quantity" },
    { title: "Line Total", render: (_, row) => `$${(row.price * row.quantity).toFixed(2)}` },
    { title: "", render: (_, row) => <Button danger type="link" onClick={() => setLines((current) => current.filter((line) => line.menu_item_id !== row.menu_item_id))}>Remove</Button> },
  ];
  return <div>
    <Title level={2}>Create Order</Title>
    <Form form={form} layout="vertical" onFinish={submit} initialValues={{ quantity: 1 }}>
      <Space align="start" size="large" wrap>
        <Form.Item name="table_id" label="Table" rules={[{ required: true }]}>
          <Select
            style={{ width: 260 }}
            placeholder="Select an available table"
            options={tables.map((table) => {
              const isAvailable = table.status === "available";
              return {
                value: table.id,
                disabled: !isAvailable,
                label: (
                  <span style={{ color: isAvailable ? undefined : "#dc2626", fontWeight: isAvailable ? 500 : 600 }}>
                    Table {table.table_number} ({table.status})
                  </span>
                ),
              };
            })}
          />
        </Form.Item>
      </Space>
      <Space align="start" wrap>
        <Form.Item name="menu_item_id" label="Menu item"><Select showSearch optionFilterProp="label" style={{ width: 280 }} options={menu.map((item) => ({ value: item.id, label: `${item.name} — $${Number(item.price).toFixed(2)}` }))} /></Form.Item>
        <Form.Item name="quantity" label="Quantity"><InputNumber min={1} precision={0} /></Form.Item>
        <Button style={{ marginTop: 30 }} onClick={() => { const values = form.getFieldsValue(); if (!values.menu_item_id) { message.error("Choose a menu item"); return; } addItem({ ...values, quantity: Number(values.quantity || 1) }); }}>Add Item</Button>
      </Space>
      <Table rowKey="menu_item_id" columns={columns} dataSource={lines} pagination={false} />
      <Title level={4}>Total: ${subtotal.toFixed(2)}</Title>
      <Space><Button onClick={() => navigate(-1)}>Cancel</Button><Button type="primary" htmlType="submit" loading={loading}>Create Order</Button></Space>
    </Form>
  </div>;
}
