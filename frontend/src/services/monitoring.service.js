import api from './api';

const FILE_FIELDS = new Set([
  'fileOutcome',
  'fileKeuangan',
  'dokumenPendukungFile',
]);

function toFormData(payload) {
  if (payload instanceof FormData) return payload;

  const formData = new FormData();
  Object.entries(payload || {}).forEach(([key, value]) => {
    if (value === undefined) return;

    if (FILE_FIELDS.has(key)) {
      if (value instanceof File || value instanceof Blob) {
        formData.append(key, value);
      }
      return;
    }

    if (value === null) {
      formData.append(key, '');
      return;
    }

    formData.append(key, String(value));
  });

  return formData;
}

const multipartConfig = {
  headers: { 'Content-Type': undefined },
};

export default {
  getProgramMonitorings(programId) {
    return api.get(`/programs/${programId}/monitorings`);
  },
  createMonitoring(programId, payload) {
    return api.post(
      `/programs/${programId}/monitorings`,
      toFormData(payload),
      multipartConfig,
    );
  },
  updateMonitoring(id, payload) {
    return api.put(
      `/monitorings/${id}`,
      toFormData(payload),
      multipartConfig,
    );
  },
  deleteMonitoring(id) {
    return api.delete(`/monitorings/${id}`);
  },
  getMonitoringFile(id, field) {
    // field: 'outcome' | 'keuangan' | 'pendukung'
    return api.get(`/monitorings/${id}/files/${field}`, {
      responseType: 'blob',
    });
  },
};
