import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  Row,
  Col,
  Modal,
  Typography,
  Tag,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Button,
  Popconfirm,
  Empty,
  List,
  message,
} from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import TableCard from "../components/TableCard.jsx";
import { createTable, deleteTable, getTables, updateTable } from "../api/tableApi.js";
import { getOrders } from "../api/orderApi.js";
import { getList } from "../api/client.js";

const { Title, Text } = Typography;
const statusColors = { available: "green", occupied: "red", reserved: "orange" };
const orderStatusColors = {
  Pending: "orange",
  Preparing: "blue",
  Ready: "purple",
  Completed: "green",
  Cancelled: "red",
};

export default function TablePage() {
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedTable, setSelectedTable] = useState(null);
  const [editingTable, setEditingTable] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const loadTables = useCallback(async () => {
    setLoading(true);
    try {
      const [tableResult, orderResult] = await Promise.all([
        getTables({ limit: 100, sortBy: "table_number", sortDir: "asc" }),
        getOrders({ limit: 100, sortBy: "id", sortDir: "desc" }).catch(() => []),
      ]);
      setTables(getList(tableResult));
      setOrders(getList(orderResult));
    } catch (error) {
      message.error(error.message || "Failed to load tables");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadTables);
  }, [loadTables]);

  const filteredTables = useMemo(() => {
    const query = appliedSearch.trim().toLowerCase();
    return tables.filter((table) => {
      const matchesStatus = statusFilter === "all" || table.status === statusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;

      const tableNum = String(table.table_number || "");
      const tableLabel = `table ${tableNum}`.toLowerCase();
      const capacity = `${table.capacity || ""} seats`.toLowerCase();
      const status = String(table.status || "").toLowerCase();

      return (
        tableNum.includes(query) ||
        tableLabel.includes(query) ||
        capacity.includes(query) ||
        status.includes(query)
      );
    });
  }, [tables, appliedSearch, statusFilter]);

  const selectedTableOrders = useMemo(() => {
    if (!selectedTable) return [];
    return orders.filter((order) => Number(order.table_id) === Number(selectedTable.id));
  }, [orders, selectedTable]);

  const openCreate = () => {
    setEditingTable(null);
    form.resetFields();
    form.setFieldsValue({ status: "available", capacity: 2 });
    setModalOpen(true);
  };
  const openEdit = (table) => {
    setEditingTable(table);
    form.setFieldsValue(table);
    setModalOpen(true);
  };
  const closeModal = () => {
    setModalOpen(false);
    setEditingTable(null);
    form.resetFields();
  };
  const save = async (values) => {
    try {
      if (editingTable) await updateTable(editingTable.id, values);
      else await createTable(values);
      message.success(editingTable ? "Table updated" : "Table created");
      closeModal();
      await loadTables();
    } catch (error) {
      message.error(error.message || "Unable to save table");
    }
  };

  const remove = async (id) => {
    try {
      await deleteTable(id);
      message.success("Table deleted");
      await loadTables();
    } catch (error) {
      message.error(error.message || "Unable to delete table");
    }
  };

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
        <Title level={2} style={{ margin: 0 }}>
          Tables
        </Title>
        <Space wrap>
          <Input.Search
            allowClear
            enterButton="Search"
            placeholder="Search table #, capacity, status"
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
            style={{ width: 270 }}
          />
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 150 }}
            options={[
              { value: "all", label: "All Statuses" },
              ...["available", "occupied", "reserved"].map((value) => ({
                value,
                label: value,
              })),
            ]}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Add Table
          </Button>
        </Space>
      </div>
      {filteredTables.length === 0 && !loading ? (
        <Empty description="No tables found" />
      ) : (
        <Row gutter={[16, 16]}>
          {filteredTables.map((table) => (
            <Col xs={24} sm={12} md={8} lg={6} key={table.id}>
              <div style={{ position: "relative" }}>
                <TableCard
                  table={table}
                  onClick={setSelectedTable}
                  getStatusColor={(status) => statusColors[status] || "default"}
                />
                <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 8 }}>
                  <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(table)}>
                    Edit
                  </Button>
                  <Popconfirm title="Delete this table?" onConfirm={() => remove(table.id)}>
                    <Button size="small" danger icon={<DeleteOutlined />}>
                      Delete
                    </Button>
                  </Popconfirm>
                </div>
              </div>
            </Col>
          ))}
        </Row>
      )}
      {loading && <Text type="secondary">Loading tables…</Text>}

      <Modal
        title="Table Information"
        open={!!selectedTable}
        onCancel={() => setSelectedTable(null)}
        footer={
          selectedTable
            ? [
                <Button key="close" onClick={() => setSelectedTable(null)}>
                  Close
                </Button>,
                <Link key="create" to="/orders-group/order/create">
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    disabled={selectedTable.status !== "available"}
                  >
                    Create Order
                  </Button>
                </Link>,
              ]
            : null
        }
      >
        {selectedTable && (
          <div style={{ display: "grid", gap: 12 }}>
            <Text>
              <strong>Table Number:</strong> {selectedTable.table_number}
            </Text>
            <Text>
              <strong>Capacity:</strong> {selectedTable.capacity} seats
            </Text>
            <Text>
              <strong>Status:</strong>{" "}
              <Tag color={statusColors[selectedTable.status]}>{selectedTable.status}</Tag>
            </Text>
            <div>
              <Text strong style={{ display: "block", marginBottom: 8 }}>
                Recent Orders for Table {selectedTable.table_number} ({selectedTableOrders.length})
              </Text>
              <List
                size="small"
                bordered
                locale={{ emptyText: "No orders recorded for this table yet." }}
                dataSource={selectedTableOrders.slice(0, 5)}
                renderItem={(order) => (
                  <List.Item
                    actions={[
                      <Link key="view" to={`/orders-group/order/${order.id}`}>
                        View
                      </Link>,
                    ]}
                  >
                    <List.Item.Meta
                      title={
                        <span>
                          Order #{order.id}{" "}
                          <Tag color={orderStatusColors[order.status] || "default"}>
                            {order.status}
                          </Tag>
                        </span>
                      }
                      description={`$${Number(order.total_amount || 0).toFixed(2)} · ${order.payment_status || "Unpaid"}`}
                    />
                  </List.Item>
                )}
              />
            </div>
          </div>
        )}
      </Modal>
      <Modal
        title={editingTable ? "Edit Table" : "Create Table"}
        open={modalOpen}
        onCancel={closeModal}
        onOk={() => form.submit()}
        okText={editingTable ? "Save" : "Create"}
      >
        <Form form={form} layout="vertical" onFinish={save}>
          <Form.Item name="table_number" label="Table Number" rules={[{ required: true }]}>
            <InputNumber min={1} precision={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="capacity" label="Capacity (seats)" rules={[{ required: true }]}>
            <InputNumber min={1} precision={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="status" label="Status" rules={[{ required: true }]}>
            <Select
              options={["available", "occupied", "reserved"].map((value) => ({
                value,
                label: value,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
