import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import {
  AppstoreOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  SearchOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import {
  createCategories,
  deleteCategories,
  getCategories,
  getCategory,
  updateCategories,
} from "../api/categoryApi.js";
import { getEntity, getList } from "../api/client.js";
import { createMenuItems, getMenuItems, updateMenuItems, uploadMenuImage } from "../api/menuApi.js";

const { Title, Text } = Typography;
const money = (value) => `$${Number(value || 0).toFixed(2)}`;
const apiOrigin = import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") || "http://127.0.0.1:8000";

function resolveImageUrl(image) {
  const trimmed = typeof image === "string" ? image.trim() : "";
  if (!trimmed) return null;
  if (/^(https?:\/\/|data:image\/|blob:)/i.test(trimmed)) return trimmed;
  return `${apiOrigin}/storage/${trimmed.replace(/^\//, "")}`;
}

function getItemCategoryIds(item) {
  if (Array.isArray(item.categories) && item.categories.length > 0) {
    return item.categories.map((cat) => Number(cat.id));
  }
  return item.category_id ? [Number(item.category_id)] : [];
}

function FoodThumb({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || failedSrc === src) {
    return (
      <div className="w-12 h-12 rounded-lg bg-orange-50 flex items-center justify-center text-xl shrink-0">
        🍽️
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
      onError={() => setFailedSrc(src)}
    />
  );
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm] = Form.useForm();

  const [viewingCategory, setViewingCategory] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [selectedMenuIds, setSelectedMenuIds] = useState([]);

  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [editingFood, setEditingFood] = useState(null);
  const [savingFood, setSavingFood] = useState(false);
  const [uploadingFoodImage, setUploadingFoodImage] = useState(false);
  const foodFileInputRef = useRef(null);
  const [foodForm] = Form.useForm();
  const watchedFoodImage = Form.useWatch("image", foodForm);
  const foodPreviewUrl = resolveImageUrl(watchedFoodImage);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [categoryResult, menuResult] = await Promise.all([
        getCategories(),
        getMenuItems({ sortBy: "id", sortDir: "desc" }),
      ]);
      setCategories(getList(categoryResult));
      setMenuItems(getList(menuResult));
    } catch (err) {
      const msg = err.message || "Failed to load categories";
      setError(msg);
      message.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  const categoryNameById = useMemo(() => {
    const map = new Map();
    categories.forEach((cat) => map.set(Number(cat.id), cat.name));
    return map;
  }, [categories]);

  const foodsByCategoryId = useMemo(() => {
    const map = new Map();
    menuItems.forEach((item) => {
      const catIds = getItemCategoryIds(item);
      catIds.forEach((catId) => {
        if (!map.has(catId)) map.set(catId, []);
        map.get(catId).push(item);
      });
    });
    return map;
  }, [menuItems]);

  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return categories;
    return categories.filter((cat) => String(cat.name || "").toLowerCase().includes(query));
  }, [categories, search]);

  const viewingFoods = useMemo(() => {
    if (!viewingCategory) return [];
    const fromMenu = foodsByCategoryId.get(Number(viewingCategory.id));
    if (fromMenu && fromMenu.length > 0) return fromMenu;
    return Array.isArray(viewingCategory.menu_items) ? viewingCategory.menu_items : [];
  }, [viewingCategory, foodsByCategoryId]);

  const assignableFoodsForView = useMemo(() => {
    if (!viewingCategory) return [];
    return menuItems.filter((item) => !getItemCategoryIds(item).includes(Number(viewingCategory.id)));
  }, [menuItems, viewingCategory]);

  const assignableFoodsForModal = useMemo(() => {
    return menuItems.filter(
      (item) => !editingCategory || !getItemCategoryIds(item).includes(Number(editingCategory.id))
    );
  }, [menuItems, editingCategory]);

  const openView = async (cat) => {
    setViewingCategory(cat);
    setSelectedMenuIds([]);
    setViewLoading(true);
    try {
      const detail = await getCategory(cat.id);
      if (detail?.id) {
        setViewingCategory(detail);
      }
    } catch {
      // Keep list data if detail fetch is unavailable
    } finally {
      setViewLoading(false);
    }
  };

  const openAdd = () => {
    setEditingCategory(null);
    categoryForm.resetFields();
    categoryForm.setFieldsValue({ name: "", menu_item_ids: [] });
    setCategoryModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditingCategory(cat);
    categoryForm.resetFields();
    categoryForm.setFieldsValue({ name: cat.name, menu_item_ids: [] });
    setCategoryModalOpen(true);
  };

  const assignFoodsToCategory = async (categoryId, foodIds, categoryName) => {
    const targetName = categoryName || categoryNameById.get(Number(categoryId));
    if (!targetName || !foodIds.length) return;
    await updateCategories(categoryId, targetName, foodIds);
  };

  const handleSaveCategory = async (values) => {
    setSaving(true);
    try {
      const trimmedName = values.name.trim();
      const extraMenuIds = Array.isArray(values.menu_item_ids) ? values.menu_item_ids : [];
      let targetId = editingCategory?.id;

      if (editingCategory) {
        await updateCategories(editingCategory.id, trimmedName, extraMenuIds);
      } else {
        const created = getEntity(await createCategories(trimmedName, extraMenuIds), "category");
        targetId = created?.id;
      }

      message.success(
        editingCategory
          ? extraMenuIds.length > 0
            ? `Category updated and ${extraMenuIds.length} food(s) added`
            : "Category updated"
          : extraMenuIds.length > 0
            ? `Category created with ${extraMenuIds.length} food(s)`
            : "Category created"
      );

      setCategoryModalOpen(false);
      setEditingCategory(null);
      categoryForm.resetFields();
      await loadData();
      if (viewingCategory?.id === targetId) {
        await openView({ ...viewingCategory, name: trimmedName });
      }
    } catch (err) {
      message.error(err.message || "Unable to save category");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (cat) => {
    try {
      await deleteCategories(cat.id);
      message.success("Category deleted");
      if (viewingCategory?.id === cat.id) {
        setViewingCategory(null);
      }
      await loadData();
    } catch (err) {
      message.error(err.message || "Unable to delete category");
    }
  };

  const handlePutFoodsInCategory = async () => {
    if (!viewingCategory || selectedMenuIds.length === 0) return;
    setAssigning(true);
    try {
      await assignFoodsToCategory(viewingCategory.id, selectedMenuIds);
      message.success(`Added ${selectedMenuIds.length} menu food(s) to ${viewingCategory.name}`);
      setSelectedMenuIds([]);
      await loadData();
      await openView(viewingCategory);
    } catch (err) {
      message.error(err.message || "Unable to put food items in category");
    } finally {
      setAssigning(false);
    }
  };

  const openCreateFoodInCategory = () => {
    if (!viewingCategory) return;
    setEditingFood(null);
    foodForm.resetFields();
    foodForm.setFieldsValue({
      category_ids: [viewingCategory.id],
      status: "available",
    });
    setFoodModalOpen(true);
  };

  const openEditFood = (item) => {
    setEditingFood(item);
    foodForm.resetFields();
    foodForm.setFieldsValue({
      name: item.name,
      category_ids: getItemCategoryIds(item).length > 0 ? getItemCategoryIds(item) : (viewingCategory ? [viewingCategory.id] : []),
      price: Number(item.price || 0),
      status: item.status || "available",
      image: item.image || "",
      description: item.description || "",
    });
    setFoodModalOpen(true);
  };

  const handleFoodImageChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadingFoodImage(true);
    try {
      const result = await uploadMenuImage(file);
      const uploadedPath = result?.path || result?.url;
      if (!uploadedPath) {
        throw new Error("Image upload did not return a path");
      }
      foodForm.setFieldValue("image", uploadedPath);
      message.success("Picture uploaded");
    } catch (err) {
      message.error(err.message || "Failed to upload picture");
    } finally {
      setUploadingFoodImage(false);
    }
  };

  const handleSaveFood = async (values) => {
    setSavingFood(true);
    try {
      const payload = {
        ...values,
        category_id: values.category_ids?.[0],
        image: values.image?.trim() || null,
        description: values.description?.trim() || null,
      };
      if (editingFood) {
        await updateMenuItems(editingFood.id, payload);
        message.success("Food item updated");
      } else {
        await createMenuItems(payload);
        message.success("New food added to category");
      }
      setFoodModalOpen(false);
      setEditingFood(null);
      foodForm.resetFields();
      await loadData();
      if (viewingCategory) {
        await openView(viewingCategory);
      }
    } catch (err) {
      message.error(err.message || "Unable to save food item");
    } finally {
      setSavingFood(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Categories
          </Title>
          <Text type="secondary">
            Read, update, and organize categories with food items from your menu.
          </Text>
        </div>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search categories"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 220 }}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
            Add Category
          </Button>
        </Space>
      </div>

      {error && <Alert type="error" showIcon message={error} />}

      {loading ? (
        <div className="py-16 text-center text-gray-500">Loading categories…</div>
      ) : filteredCategories.length === 0 ? (
        <Card>
          <Empty description="No categories found. Click Add Category to create one." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredCategories.map((cat) => {
            const catFoods = foodsByCategoryId.get(Number(cat.id)) || cat.menu_items || [];
            const foodCount = catFoods.length || cat.menu_items_count || 0;
            return (
              <Card
                key={cat.id}
                hoverable
                className="flex flex-col justify-between"
                actions={[
                  <Button
                    key="view"
                    type="text"
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => openView(cat)}
                  >
                    Foods
                  </Button>,
                  <Button
                    key="edit"
                    type="text"
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => openEdit(cat)}
                  >
                    Edit
                  </Button>,
                  <Popconfirm
                    key="delete"
                    title={
                      foodCount > 0
                        ? `Delete "${cat.name}"? This also deletes its ${foodCount} menu item(s).`
                        : `Delete category "${cat.name}"?`
                    }
                    onConfirm={() => handleDeleteCategory(cat)}
                    okButtonProps={{ danger: true }}
                  >
                    <Button type="text" size="small" danger icon={<DeleteOutlined />}>
                      Delete
                    </Button>
                  </Popconfirm>,
                ]}
              >
                <div className="cursor-pointer" onClick={() => openView(cat)}>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <Space>
                      <AppstoreOutlined style={{ color: "#E67E22", fontSize: 18 }} />
                      <Text strong className="text-base text-[#2C3E50]">
                        {cat.name}
                      </Text>
                    </Space>
                    <Tag color={foodCount > 0 ? "orange" : "default"}>{foodCount} foods</Tag>
                  </div>

                  {catFoods.length > 0 ? (
                    <div className="flex flex-wrap gap-1 min-h-12 items-start">
                      {catFoods.slice(0, 3).map((item) => (
                        <Tag key={item.id} style={{ marginInlineEnd: 0 }}>
                          {item.name}
                        </Tag>
                      ))}
                      {catFoods.length > 3 && (
                        <Tag color="blue" style={{ marginInlineEnd: 0 }}>
                          +{catFoods.length - 3} more
                        </Tag>
                      )}
                    </div>
                  ) : (
                    <Text type="secondary" className="block min-h-12 text-xs">
                      No foods assigned yet. Click Foods to put menu items here.
                    </Text>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Read Category & Put Food from Menu Modal */}
      <Modal
        title={
          viewingCategory ? (
            <Space>
              <AppstoreOutlined style={{ color: "#E67E22" }} />
              <span>{viewingCategory.name}</span>
              <Tag color="orange">{viewingFoods.length} foods</Tag>
            </Space>
          ) : (
            "Category Details"
          )
        }
        open={!!viewingCategory}
        onCancel={() => setViewingCategory(null)}
        width={720}
        footer={[
          <Button key="close" onClick={() => setViewingCategory(null)}>
            Close
          </Button>,
          viewingCategory && (
            <Button
              key="edit"
              icon={<EditOutlined />}
              onClick={() => openEdit(viewingCategory)}
            >
              Edit Category
            </Button>
          ),
        ]}
      >
        {viewingCategory && (
          <div className="space-y-5">
            <Descriptions bordered size="small" column={{ xs: 1, sm: 3 }}>
              <Descriptions.Item label="Category ID">#{viewingCategory.id}</Descriptions.Item>
              <Descriptions.Item label="Name">{viewingCategory.name}</Descriptions.Item>
              <Descriptions.Item label="Menu Foods">
                {viewingFoods.length} total (
                {viewingFoods.filter((f) => f.status === "available").length} available)
              </Descriptions.Item>
            </Descriptions>

            <Card
              size="small"
              title="Put Food from Menu into This Category"
              extra={
                <Button size="small" icon={<PlusOutlined />} onClick={openCreateFoodInCategory}>
                  New Food
                </Button>
              }
            >
              <Space.Compact style={{ width: "100%" }}>
                <Select
                  mode="multiple"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder={
                    assignableFoodsForView.length > 0
                      ? "Select existing food(s) from menu to put in this category"
                      : "All existing menu foods are already in this category"
                  }
                  disabled={assignableFoodsForView.length === 0}
                  value={selectedMenuIds}
                  onChange={setSelectedMenuIds}
                  style={{ width: "100%" }}
                  options={assignableFoodsForView.map((item) => {
                    const currentCatName =
                      categoryNameById.get(Number(item.category_id)) ||
                      item.category?.name ||
                      "Other";
                    return {
                      value: item.id,
                      label: `${item.name} · ${money(item.price)} (${currentCatName})`,
                    };
                  })}
                />
                <Button
                  type="primary"
                  loading={assigning}
                  disabled={selectedMenuIds.length === 0}
                  onClick={handlePutFoodsInCategory}
                >
                  Put in Category
                </Button>
              </Space.Compact>
            </Card>

            <div>
              <Title level={5} style={{ marginBottom: 8 }}>
                Foods in {viewingCategory.name}
              </Title>
              <List
                loading={viewLoading}
                bordered
                locale={{ emptyText: "No food items in this category yet." }}
                dataSource={viewingFoods}
                renderItem={(item) => (
                  <List.Item
                    actions={[
                      <Button
                        key="edit-food"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => openEditFood(item)}
                      >
                        Edit / Move
                      </Button>,
                    ]}
                  >
                    <List.Item.Meta
                      avatar={<FoodThumb src={resolveImageUrl(item.image)} alt={item.name} />}
                      title={
                        <Space>
                          <Text strong>{item.name}</Text>
                          <Tag color={item.status === "available" ? "green" : "default"}>
                            {item.status}
                          </Tag>
                        </Space>
                      }
                      description={
                        <div>
                          <Text strong className="text-orange-600">
                            {money(item.price)}
                          </Text>
                          {item.description && (
                            <Text type="secondary" className="ml-2">
                              — {item.description}
                            </Text>
                          )}
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Update Category Modal */}
      <Modal
        title={editingCategory ? "Update Category" : "Create Category"}
        open={categoryModalOpen}
        onCancel={() => {
          setCategoryModalOpen(false);
          setEditingCategory(null);
          categoryForm.resetFields();
        }}
        onOk={() => categoryForm.submit()}
        confirmLoading={saving}
        okText={editingCategory ? "Save Changes" : "Create"}
      >
        <Form form={categoryForm} layout="vertical" onFinish={handleSaveCategory}>
          <Form.Item
            name="name"
            label="Category Name"
            rules={[{ required: true, message: "Please enter a category name" }]}
          >
            <Input placeholder="e.g. Khmer Mains, Drinks, Desserts" />
          </Form.Item>

          <Form.Item
            name="menu_item_ids"
            label="Put Existing Foods from Menu (Optional)"
          >
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={
                assignableFoodsForModal.length > 0
                  ? "Select menu food(s) to put into this category"
                  : "No other menu foods available"
              }
              disabled={assignableFoodsForModal.length === 0}
              options={assignableFoodsForModal.map((item) => {
                const currentCatName =
                  categoryNameById.get(Number(item.category_id)) ||
                  item.category?.name ||
                  "Other";
                return {
                  value: item.id,
                  label: `${item.name} · ${money(item.price)} (${currentCatName})`,
                };
              })}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Create / Edit Food Item inside Category Modal */}
      <Modal
        title={editingFood ? "Edit / Move Food Item" : "Add New Food to Category"}
        open={foodModalOpen}
        onCancel={() => {
          setFoodModalOpen(false);
          setEditingFood(null);
          foodForm.resetFields();
        }}
        onOk={() => foodForm.submit()}
        confirmLoading={savingFood}
        okText={editingFood ? "Save Food" : "Add Food"}
      >
        <Form form={foodForm} layout="vertical" onFinish={handleSaveFood}>
          <Form.Item
            name="name"
            label="Food Name"
            rules={[{ required: true, message: "Enter a food name" }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="category_ids"
            label="Categories (can select multiple)"
            rules={[{ required: true, message: "Select at least one category" }]}
          >
            <Select
              mode="multiple"
              allowClear
              placeholder="Select one or more categories"
              options={categories.map((cat) => ({ value: cat.id, label: cat.name }))}
            />
          </Form.Item>
          <Form.Item
            name="price"
            label="Price (USD)"
            rules={[{ required: true, message: "Enter a price" }]}
          >
            <InputNumber min={0} step={0.01} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="status" label="Status" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "available", label: "Available" },
                { value: "unavailable", label: "Unavailable" },
              ]}
            />
          </Form.Item>
          <Form.Item name="image" hidden>
            <Input />
          </Form.Item>
          <Form.Item label="Picture from PC">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  ref={foodFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFoodImageChange}
                  style={{ display: "none" }}
                />
                <Button
                  icon={<UploadOutlined />}
                  loading={uploadingFoodImage}
                  onClick={() => foodFileInputRef.current?.click()}
                >
                  {uploadingFoodImage ? "Uploading..." : "Choose Picture from PC"}
                </Button>
                {watchedFoodImage && (
                  <Button size="small" danger onClick={() => foodForm.setFieldValue("image", null)}>
                    Remove
                  </Button>
                )}
              </div>
              {foodPreviewUrl && (
                <img
                  src={foodPreviewUrl}
                  alt="Food preview"
                  className="h-28 w-full object-cover rounded-md border border-gray-200"
                />
              )}
            </div>
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
