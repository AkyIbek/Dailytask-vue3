import API from "./api";

// Регистрация с username
export const registerUser = (username, email, password) => {
    return API.post("/auth/register", { username, email, password });
};
// Логин остаётся без изменений
export const loginUser = (email, password) => {
    return API.post("/auth/login", { email, password });
};
