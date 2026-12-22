import api from './api';

export const publicationService = {
  getPublications(params = {}) {
    return api.get('/documents/publications', { params });
  },

  getProgramsForSelect() {
    return api.get('/programs', { params: { page: 1, limit: 100 } });
  },

  async openDocumentFile(documentId) {
    const response = await api.get(`/documents/${documentId}/file`, {
      responseType: 'blob',
    });
    const contentType = response.headers['content-type'] || 'application/octet-stream';
    const blob = new Blob([response.data], { type: contentType });
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  },

  uploadFile(programId, documentTypeId, file) {
    const formData = new FormData();
    formData.append('documentTypeId', documentTypeId);
    formData.append('file', file);
    return api.post(`/programs/${programId}/documents/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  uploadLink(programId, documentTypeId, externalUrl) {
    return api.post(`/programs/${programId}/documents/link`, {
      documentTypeId: Number(documentTypeId),
      externalUrl,
    });
  },
};
