import api from "./axios";

export const getDispatches = async () => (await api.get("/dispatch")).data;
export const createDispatch = async (dispatch) =>
  (await api.post("/dispatch", dispatch)).data;
export const updateDispatchStatus = async (id, status) =>
  (await api.put(`/dispatch/${id}/status`, { status })).data;
