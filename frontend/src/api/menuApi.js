import { apiRequest, jsonOptions } from "./client.js";

const endpoint = "/menuItems";
export const getMenuItems = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiRequest(`${endpoint}${query ? `?${query}` : ""}`);
};
export const createMenuItems = (data) => apiRequest(endpoint, jsonOptions("POST", data));
export const updateMenuItems = (id, data) => apiRequest(`${endpoint}/${id}`, jsonOptions("PUT", data));
export const deleteMenuItems = (id) => apiRequest(`${endpoint}/${id}`, { method: "DELETE", headers: { Accept: "application/json" } });
async function compressImageIfNeeded(file, maxBytes = 1500000, maxDim = 1200) {
  if (!file || (file.size <= maxBytes && /image\/(jpeg|png|webp)/i.test(file.type))) {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const baseName = (file.name || "menu-item").replace(/\.[^.]+$/, "");
          resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

function canLoadImage(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(false);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

export const uploadMenuImage = async (file) => {
  const preparedFile = await compressImageIfNeeded(file);
  try {
    const formData = new FormData();
    formData.append("image", preparedFile);
    const result = await apiRequest("/images", { method: "POST", body: formData });
    const apiOrigin = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api")
      .replace(/\/api\/?$/, "");
    const checkUrl = result?.url || (result?.path ? `${apiOrigin}/storage/${String(result.path).replace(/^\//, "")}` : "");
    if (await canLoadImage(checkUrl)) {
      return result;
    }
  } catch {
    // Fall back to embedded data URL when file storage is unavailable (e.g. serverless)
  }
  const smallFile = await compressImageIfNeeded(file, 80000, 720);
  const dataUrl = await fileToDataUrl(smallFile);
  return { path: dataUrl, url: dataUrl };
};
