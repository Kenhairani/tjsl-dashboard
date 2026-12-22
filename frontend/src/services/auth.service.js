import api from './api';

export default {
  login(email, password) {
    return api.post('/auth/login', { email, password });
  },
  getMe() {
    return api.get('/auth/me');
  },
  changePassword(currentPassword, newPassword) {
    return api.post('/auth/change-password', { currentPassword, newPassword });
  },
};
