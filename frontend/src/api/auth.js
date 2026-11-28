import api from "./axios";

export const login = async (username, password) =>
  (await api.post("/auth/login", { username, password })).data;

export const register = async (username, password, role) =>
  (await api.post("/auth/register", { username, password, role })).data;
