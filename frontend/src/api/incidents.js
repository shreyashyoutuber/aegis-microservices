import api from "./axios";

export const getIncidents = async () => {
  const response = await api.get("/incidents");
  return response.data;
};

export const getIncidentById = async (id) => {
  const response = await api.get(`/incidents/${id}`);
  return response.data;
};

export const createIncident = async (incident) => {
  const response = await api.post("/incidents", {
    title: incident.title,
    description: incident.description || "",
    type: incident.type,
    location: incident.location,
    reportedBy: incident.reportedBy || "System Operator",
  });

  return response.data;
};

export const updateIncidentStatus = async (id, status) => {
  const response = await api.put(`/incidents/${id}/status`, {
    status,
  });

  return response.data;
};

export const deleteIncident = async (id) => {
  const response = await api.delete(`/incidents/${id}`);
  return response.data;
};