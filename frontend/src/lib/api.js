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

// Blocks API
export const blocksApi = {
  getAll: (siteId) => api.get('/blocks', { params: { site_id: siteId } }),
  create: (data) => api.post('/blocks', data),
  update: (id, data) => api.put(`/blocks/${id}`, data),
  delete: (id) => api.delete(`/blocks/${id}`),
};

// Apartments API
export const apartmentsApi = {
  getAll: (blockId) => api.get('/apartments', { params: { block_id: blockId } }),
  update: (id, data) => api.put(`/apartments/${id}`, data),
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
  trigger: (id, action) => api.post(`/gates/${id}/trigger`, null, { params: { action } }),
};

// Logs API
export const logsApi = {
  getAll: (limitOrParams) => {
    // Support both number (limit) and object params
    const params = typeof limitOrParams === 'number' 
      ? { limit: limitOrParams } 
      : limitOrParams;
    return api.get('/logs', { params });
  },
  create: (data) => api.post('/logs', data),
  getLatest: () => api.get('/logs/latest'),
};

// System API
export const systemApi = {
  getStatus: () => api.get('/system/status'),
};

// Stream API
export const streamApi = {
  start: (cameraId) => api.post(`/stream/start/${cameraId}`),
  stop: (cameraId) => api.post(`/stream/stop/${cameraId}`),
  getFrame: (cameraId) => api.get(`/stream/frame/${cameraId}`, { responseType: 'blob' }),
  getFrame64: (cameraId) => api.get(`/stream/frame64/${cameraId}`),
  getStatus: () => api.get('/stream/status'),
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
  updateAll: (settings) => api.put('/settings', settings),
  updateBulk: (settings) => api.put('/settings', settings),
};

// Check Plate API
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

// Export/Import API
export const dataApi = {
  exportExcel: () => api.get('/export/excel', { responseType: 'blob' }),
  exportAll: () => api.get('/export/all', { responseType: 'blob' }),
  importExcel: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/import/excel', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  importPlates: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/import/plates', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
};

export default api;
