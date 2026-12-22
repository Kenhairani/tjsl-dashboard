import api from './api';

export default {
  getUsers() {
    return api.get('/users');
  },
  createUser(payload) {
    return api.post('/users', payload);
  },
  setUserActive(id, isActive) {
    return api.put(`/users/${id}/status`, { isActive });
  },
  resetPassword(id) {
    return api.post(`/users/${id}/reset-password`);
  },
};
