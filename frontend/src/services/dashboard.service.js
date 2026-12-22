import api from './api';

export default {
  getStatistics(params) {
    return api.get('/dashboard/statistics', { params });
  },
};
