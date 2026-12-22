import api from './api';

export default {
  getProgramMonitorings(programId) {
    return api.get(`/programs/${programId}/monitorings`);
  },
  createMonitoring(programId, payload) {
    return api.post(`/programs/${programId}/monitorings`, payload);
  },
  updateMonitoring(id, payload) {
    return api.put(`/monitorings/${id}`, payload);
  },
  deleteMonitoring(id) {
    return api.delete(`/monitorings/${id}`);
  },
};
