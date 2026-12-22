import api from './api';

export default {
  getPrograms(params) {
    return api.get('/programs', { params });
  },
  getProgramById(id) {
    return api.get(`/programs/${id}`);
  },
  createProgram(payload) {
    return api.post('/programs', payload);
  },
  updateProgram(id, payload) {
    return api.put(`/programs/${id}`, payload);
  },
  archiveProgram(id, archived = true) {
    return api.put(`/programs/${id}/archive`, { archived });
  },
};
