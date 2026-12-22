import api from './api';

export default {
  getAuditLogs(params) {
    return api.get('/audit-logs', { params });
  },
};
