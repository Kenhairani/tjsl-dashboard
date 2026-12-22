import api from './api';

export default {
  getProgramsReport(params) {
    return api.get('/reports/programs', { params });
  },

  exportExcel(params) {
    return api.get('/reports/export/excel', { params, responseType: 'blob' });
  },
};
