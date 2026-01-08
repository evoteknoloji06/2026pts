import axios from 'axios';

const API_URL = `${process.env.REACT_APP_BACKEND_URL}/api`;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Sites API
export const sitesApi = {
  getAll: () => api.get('/sites'),
  create: (data) => api.post('/sites', data),
  update: (id, data) => api.put(`/sites/${id}`, data),
  delete: (id) => api.delete(`/sites/${id}`),
};

// Cameras API
export const camerasApi = {
  getAll: () => api.get('/cameras'),
  getOne: (id) => api.get(`/cameras/${id}`),
  create: (data) => api.post('/cameras', data),
  update: (id, data) => api.put(`/cameras/${id}`, data),
  delete: (id) => api.delete(`/cameras/${id}`),
};

// Plates API
export const platesApi = {
  getAll: (params) => api.get('/plates', { params }),
  create: (data) => api.post('/plates', data),
  update: (id, data) => api.put(`/plates/${id}`, data),
  delete: (id) => api.delete(`/plates/${id}`),
};

// Gates API
export const gatesApi = {
  getAll: () => api.get('/gates'),
  create: (data) => api.post('/gates', data),
  update: (id, data) => api.put(`/gates/${id}`, data),
  delete: (id) => api.delete(`/gates/${id}`),
  test: (id, action) => api.post(`/gates/${id}/test`, null, { params: { action } }),
};

// Logs API
export const logsApi = {
  getAll: (params) => api.get('/logs', { params }),
  create: (data) => api.post('/logs', data),
};

// System API
export const systemApi = {
  getStatus: () => api.get('/system/status'),
};

// Reports API
export const reportsApi = {
  getDaily: (days = 7) => api.get('/reports/daily', { params: { days } }),
  getHourly: () => api.get('/reports/hourly'),
  getTopPlates: (limit = 10) => api.get('/reports/plates', { params: { limit } }),
};

// Settings API
export const settingsApi = {
  getAll: () => api.get('/settings'),
  update: (key, value) => api.put(`/settings/${key}`, null, { params: { value } }),
};

// Check Plate API (for testing)
export const checkPlateApi = {
  check: (plateNumber, cameraId, confidence, imageUrl) => 
    api.post('/check-plate', null, { 
      params: { 
        plate_number: plateNumber, 
        camera_id: cameraId, 
        confidence, 
        image_url: imageUrl 
      } 
    }),
};

export default api;
