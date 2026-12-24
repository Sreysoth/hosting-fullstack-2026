import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Empty, Form, Input, InputNumber, message, Modal, Popconfirm, Select, Space, Tag, Typography } from "antd";
import { DeleteOutlined, EditOutlined, MinusOutlined, PlusOutlined, ShoppingCartOutlined, UploadOutlined } from "@ant-design/icons";
import { getMenuItems, createMenuItems, updateMenuItems, deleteMenuItems, uploadMenuImage } from "../api/menuApi.js";
import { getCategories } from "../api/categoryApi.js";
import { getList } from "../api/client.js";
import { getTables } from "../api/tableApi.js";
import { getMe } from "../api/userApi.js";
import { createOrder, createOrderItem } from "../api/orderApi.js";

const { Title, Text } = Typography;
const money = (value) => `$${Number(value || 0).toFixed(2)}`;
const apiOrigin = import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") || "http://127.0.0.1:8000";

function resolveImageUrl(image) {
  const trimmed = typeof image === "string" ? image.trim() : "";
  if (!trimmed) return null;
  if (/^(https?:\/\/|data:image\/|blob:)/i.test(trimmed)) return trimmed;
  return `${apiOrigin}/storage/${trimmed.replace(/^\//, "")}`;
}

function MenuItemCover({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || failedSrc === src) {
    return <div className="h-36 bg-orange-50 flex items-center justify-center text-4xl">🍽️</div>;
  }
  return <img src={src} alt={alt} className="h-36 w-full object-cover" onError={() => setFailedSrc(src)} />;
}

function getItemCategoryIds(item) {
  if (Array.isArray(item.categories) && item.categories.length > 0) {
    return item.categories.map((cat) => Number(cat.id));
  }
  return item.category_id ? [Number(item.category_id)] : [];
}

export default function MenuPage() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tables, setTables] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState();
  const [tableId, setTableId] = useState();
  const [userId, setUserId] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("auth_user") || "null")?.id ?? null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [failedPreviewSrc, setFailedPreviewSrc] = useState(null);
  const fileInputRef = useRef(null);
  const [form] = Form.useForm();
  const watchedImage = Form.useWatch("image", form);
  const previewImageUrl = localPreviewUrl || resolveImageUrl(watchedImage);

  async function loadMenuItems() {
    setLoading(true);
    try {
      setItems(getList(await getMenuItems({ sortBy: "id", sortDir: "desc" })));
    } catch (error) {
      message.error(error.message || "Failed to load menu items");
    } finally { setLoading(false); }
  }

  async function loadTablesList() {
    try {
      setTables(getList(await getTables({ limit: 100, sortBy: "table_number", sortDir: "asc" })));
    } catch {
      // ignore background refresh errors
    }
  }

  useEffect(() => {
    void Promise.all([
      getMenuItems({ sortBy: "id", sortDir: "desc" }),
      getCategories(),
      getTables({ limit: 100, sortBy: "table_number", sortDir: "asc" }),
    ]).then(([menuResult, categoryResult, tableResult]) => {
      setItems(getList(menuResult));
      setCategories(getList(categoryResult));
      setTables(getList(tableResult));
    }).catch((error) => message.error(error.message || "Failed to load menu data"))
      .finally(() => setLoading(false));

    if (!userId && localStorage.getItem("auth_token")) {
      getMe()
        .then((res) => {
          const user = res?.user ?? res?.data ?? res;
          if (user?.id) {
            setUserId(user.id);
            localStorage.setItem("auth_user", JSON.stringify(user));
          }
        })
        .catch(() => {});
    }
  }, [userId]);

  const filteredItems = useMemo(() => items.filter((item) => {
    const matchesName = item.name?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = !categoryFilter || getItemCategoryIds(item).includes(Number(categoryFilter));
    return matchesName && matchesCategory;
  }), [items, search, categoryFilter]);
  const subtotal = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const totalItems = cart.reduce((sum, line) => sum + line.quantity, 0);

  const addToCart = (item) => {
    if (item.status !== "available") return;
    setCart((current) => {
      const existing = current.find((line) => line.id === item.id);
      return existing
        ? current.map((line) => line.id === item.id ? { ...line, quantity: line.quantity + 1 } : line)
        : [...current, { id: item.id, name: item.name, price: Number(item.price), quantity: 1 }];
    });
  };
  const changeQuantity = (id, amount) => setCart((current) => current
    .map((line) => line.id === id ? { ...line, quantity: line.quantity + amount } : line)
    .filter((line) => line.quantity > 0));

  const openAdd = () => {
    setEditingItem(null);
    setFailedPreviewSrc(null);
    setLocalPreviewUrl(null);
    form.resetFields();
    form.setFieldsValue({ status: "available", category_ids: [] });
    setModalOpen(true);
  };
  const openEdit = (item) => {
    setEditingItem(item);
    setFailedPreviewSrc(null);
    setLocalPreviewUrl(null);
    form.setFieldsValue({
      ...item,
      category_ids: getItemCategoryIds(item),
    });
    setModalOpen(true);
  };
  const handleImageFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const tempUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(tempUrl);
    setUploadingImage(true);
    setFailedPreviewSrc(null);
    try {
      const result = await uploadMenuImage(file);
      const uploadedPath = result?.path || result?.url;
      if (!uploadedPath) {
        throw new Error("Image upload did not return a path");
      }
      form.setFieldValue("image", uploadedPath);
      message.success("Picture uploaded");
    } catch (error) {
      setLocalPreviewUrl(null);
      message.error(error.message || "Failed to upload picture");
    } finally {
      setUploadingImage(false);
    }
  };
  const saveMenuItem = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        ...values,
        category_id: values.category_ids?.[0],
        image: values.image?.trim() || null,
      };
      if (editingItem) await updateMenuItems(editingItem.id, payload);
      else await createMenuItems(payload);
      message.success(editingItem ? "Menu item updated" : "Menu item created");
      setModalOpen(false);
      await loadMenuItems();
    } catch (error) {
      if (error?.errorFields) return;
      message.error(error.message || "Unable to save menu item");
    }
  };
  const removeMenuItem = async (id) => {
    try {
      await deleteMenuItems(id);
      setCart((current) => current.filter((line) => line.id !== id));
      message.success("Menu item deleted");
      await loadMenuItems();
    } catch (error) { message.error(error.message || "Unable to delete menu item"); }
  };

  const placeOrder = async () => {
    if (!cart.length) { message.warning("Add menu items to the cart first"); return; }
    if (!tableId) { message.warning("Choose an available table"); return; }
    if (!userId) { message.warning("Please log in first"); return; }
    setPlacingOrder(true);
    try {
      const response = await createOrder({ user_id: userId, table_id: tableId, subtotal, total_discount: 0, total_amount: subtotal, status: "Pending", payment_status: "Unpaid" });
      const order = response.order ?? response.data?.order ?? response;
      for (const line of cart) {
        await createOrderItem({ order_id: order.id, menu_item_id: line.id, quantity: line.quantity, price: line.price, discount: 0, subtotal: line.price * line.quantity });
      }
      message.success(`Order #${order.id} created`);
      setCart([]);
      setTableId(undefined);
      await loadTablesList();
    } catch (error) {
      message.error(error.message || "Unable to create order");
    } finally { setPlacingOrder(false); }
  };

  return <div className="flex flex-col h-full min-h-0">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4 shrink-0">
      <div><Title level={2} style={{ margin: 0 }}>Menu</Title><Text type="secondary">Choose items and add them to the order cart.</Text></div>
      <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>Add Menu Item</Button>
    </div>
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-6 flex-1 min-h-0 overflow-hidden">
      <section className="flex flex-col h-full min-h-0 overflow-hidden">
        <Space wrap className="shrink-0" style={{ display: "flex", marginBottom: 16 }}>
          <Input.Search placeholder="Search menu" allowClear onChange={(event) => setSearch(event.target.value)} style={{ width: 260 }} />
          <Select allowClear placeholder="All categories" value={categoryFilter} onChange={setCategoryFilter} style={{ width: 200 }} options={categories.map((category) => ({ value: category.id, label: category.name }))} />
        </Space>
        <div className="flex-1 min-h-0 overflow-y-auto pr-2">
        {loading ? <div className="py-16 text-center">Loading menu…</div> : filteredItems.length === 0 ? <Empty description="No menu items found" /> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 pb-2 items-stretch">
            {filteredItems.map((item) => {
              const itemCats = Array.isArray(item.categories) && item.categories.length > 0
                ? item.categories
                : categories.filter((entry) => Number(entry.id) === Number(item.category_id));
              const imageUrl = resolveImageUrl(item.image);
              return <Card
                key={item.id}
                hoverable
                className="h-full flex flex-col overflow-hidden"
                styles={{ body: { flex: 1, display: "flex", flexDirection: "column", padding: 16 } }}
                cover={<MenuItemCover src={imageUrl} alt={item.name} />}
              >
                <div className="flex flex-col flex-1">
                  <div className="flex items-start justify-between gap-2 min-h-7">
                    <Text strong className="text-base line-clamp-1" title={item.name}>{item.name}</Text>
                    <Tag color={item.status === "available" ? "green" : "default"} style={{ marginInlineEnd: 0, flexShrink: 0 }}>{item.status}</Tag>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5 min-h-6 items-start">
                    {itemCats.length > 0 ? itemCats.slice(0, 2).map((cat) => (
                      <Tag key={cat.id} color="orange" style={{ marginInlineEnd: 0 }}>{cat.name}</Tag>
                    )) : <Tag style={{ marginInlineEnd: 0 }}>Menu item</Tag>}
                    {itemCats.length > 2 && <Tag color="blue" style={{ marginInlineEnd: 0 }}>+{itemCats.length - 2}</Tag>}
                  </div>
                  <div className="mt-2 min-h-10 text-sm text-gray-500 line-clamp-2">
                    {item.description || ""}
                  </div>
                  <div className="mt-auto pt-3">
                    <div className="flex justify-between items-center">
                      <Text strong className="text-lg text-orange-600">{money(item.price)}</Text>
                      <Button type="primary" icon={<PlusOutlined />} disabled={item.status !== "available"} onClick={() => addToCart(item)}>Add</Button>
                    </div>
                    <div className="flex justify-end gap-1 mt-2 border-t border-gray-100 pt-2">
                      <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openEdit(item)}>Edit</Button>
                      <Popconfirm title="Delete this menu item?" onConfirm={() => removeMenuItem(item.id)}><Button size="small" type="text" danger icon={<DeleteOutlined />}>Delete</Button></Popconfirm>
                    </div>
                  </div>
                </div>
              </Card>;
            })}
          </div>
        )}
        </div>
      </section>
      <aside className="shrink-0">
        <Card title={<span><ShoppingCartOutlined /> Order Cart ({totalItems})</span>}>
          <Space direction="vertical" size="middle" className="w-full">
            <Select
              placeholder="Select available table"
              value={tableId}
              onChange={setTableId}
              className="w-full"
              options={tables.map((table) => {
                const isAvailable = table.status === "available";
                return {
                  value: table.id,
                  disabled: !isAvailable,
                  label: (
                    <span style={{ color: isAvailable ? undefined : "#dc2626", fontWeight: isAvailable ? 500 : 600 }}>
                      Table {table.table_number} · {table.status}
                    </span>
                  ),
                };
              })}
            />
            {cart.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Your cart is empty" /> : <div className="max-h-[45vh] overflow-y-auto">
              {cart.map((line) => <div key={line.id} className="py-3 border-b last:border-0">
                <div className="flex justify-between gap-2"><Text strong>{line.name}</Text><Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label={`Remove ${line.name}`} onClick={() => setCart((current) => current.filter((item) => item.id !== line.id))} /></div>
                <div className="flex justify-between items-center mt-2"><Text type="secondary">{money(line.price)} each</Text><Space size={4}><Button size="small" icon={<MinusOutlined />} onClick={() => changeQuantity(line.id, -1)} /><Text>{line.quantity}</Text><Button size="small" icon={<PlusOutlined />} onClick={() => changeQuantity(line.id, 1)} /></Space></div>
                <div className="text-right mt-1"><Text strong>{money(line.price * line.quantity)}</Text></div>
              </div>)}
            </div>}
            <div className="flex justify-between border-t pt-3"><Text strong>Subtotal</Text><Text strong>{money(subtotal)}</Text></div>
            <Button type="primary" block size="large" loading={placingOrder} disabled={!cart.length} onClick={placeOrder}>Create Order · {money(subtotal)}</Button>
          </Space>
        </Card>
      </aside>
    </div>
    <Modal title={editingItem ? "Edit Menu Item" : "Add Menu Item"} open={modalOpen} onCancel={() => setModalOpen(false)} onOk={saveMenuItem} okText={editingItem ? "Save Changes" : "Add Item"} destroyOnClose>
      <Form form={form} layout="vertical">
        <Form.Item name="name" label="Food Name" rules={[{ required: true, message: "Enter a food name" }]}><Input /></Form.Item>
        <Form.Item name="category_ids" label="Categories" rules={[{ required: true, message: "Select at least one category" }]}>
          <Select mode="multiple" allowClear placeholder="Select one or more categories" options={categories.map((category) => ({ value: category.id, label: category.name }))} />
        </Form.Item>
        <Form.Item name="price" label="Price (USD)" rules={[{ required: true, message: "Enter a price" }]}><InputNumber min={0} step={0.01} style={{ width: "100%" }} /></Form.Item>
        <Form.Item name="status" label="Status" rules={[{ required: true }]}><Select options={[{ value: "available", label: "Available" }, { value: "unavailable", label: "Unavailable" }]} /></Form.Item>
        <Form.Item name="image" hidden><Input /></Form.Item>
        <Form.Item label="Picture from PC">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileChange}
                style={{ display: "none" }}
              />
              <Button
                icon={<UploadOutlined />}
                loading={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadingImage ? "Uploading..." : "Choose Picture from PC"}
              </Button>
              {(watchedImage || localPreviewUrl) && (
                <Button
                  size="small"
                  danger
                  onClick={() => {
                    form.setFieldValue("image", null);
                    setLocalPreviewUrl(null);
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
            {previewImageUrl && (
              <div>
                {failedPreviewSrc === previewImageUrl ? (
                  <div className="h-32 rounded-md border border-dashed border-gray-300 bg-gray-50 flex items-center justify-center text-sm text-gray-500">
                    Could not load image preview
                  </div>
                ) : (
                  <img
                    src={previewImageUrl}
                    alt="Menu item preview"
                    className="h-32 w-full object-cover rounded-md border border-gray-200"
                    onError={() => setFailedPreviewSrc(previewImageUrl)}
                  />
                )}
              </div>
            )}
          </div>
        </Form.Item>
        <Form.Item name="description" label="Description"><Input.TextArea rows={3} /></Form.Item>
      </Form>
    </Modal>
  </div>;
}
