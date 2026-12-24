import { apiRequest, jsonOptions } from "./client.js";

export const getCategories = () => apiRequest("/categories");
export const getCategory = (id) => apiRequest(`/categories/${id}`);
export const createCategories = (name, menuItemIds) =>
  apiRequest("/categories", jsonOptions("POST", menuItemIds?.length ? { name, menu_item_ids: menuItemIds } : { name }));
export const updateCategories = (id, name, menuItemIds) =>
  apiRequest(`/categories/${id}`, jsonOptions("PUT", menuItemIds?.length ? { name, menu_item_ids: menuItemIds } : { name }));
export const deleteCategories = (id) => apiRequest(`/categories/${id}`, { method: "DELETE", headers: { Accept: "application/json" } });
