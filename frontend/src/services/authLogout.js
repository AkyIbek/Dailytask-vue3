// src/services/authLogout.js
import API from "./api"; // твой axios с baseURL

export async function logoutUser() {
  // 1) удалить token на клиенте
  localStorage.removeItem("token");

  // 2) опционально: уведомим сервер (если ты реализуешь server-side logout, например, чистку cookie or blacklist)
  try {
    await API.post("/auth/logout"); // путь /auth/logout — если реализуешь на сервере
  } catch (e) {
    // Игнорируем ошибку — выход все равно произошло локально
    console.warn("logout: server call failed (ignored)", e?.message);
  }
}