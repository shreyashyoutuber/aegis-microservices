import api from "./axios";

export const getResources = async () => (await api.get("/resources")).data;
export const createResource = async (resource) => (await api.post("/resources", resource)).data;
export const updateResourceStatus = async (id, status) =>
  (await api.put(`/resources/${id}/status`, { status })).data;
export const deleteResource = async (id) => (await api.delete(`/resources/${id}`)).data;
