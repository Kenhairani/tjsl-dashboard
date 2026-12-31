import api from './api';
import documentService from './document.service';
import programService from './program.service';

export const publicationService = {
  getPublications(params = {}) {
    return documentService.getPublications(params);
  },

  getProgramsForSelect() {
    return programService.getPrograms({ page: 1, limit: 100 });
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

  async openItemFile(itemId) {
    const response = await documentService.getItemFile(itemId);
    const contentType = response.headers['content-type'] || 'application/octet-stream';
    const blob = new Blob([response.data], { type: contentType });
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  },

  uploadFile(programId, documentTypeId, file, judul = '', onProgress) {
    return documentService.uploadFile(programId, documentTypeId, file, onProgress);
  },

  uploadLink(programId, documentTypeId, externalUrl) {
    return documentService.uploadLink(programId, documentTypeId, externalUrl);
  },

  addItemFile(documentId, file, judul = '', onProgress) {
    return documentService.addItemFile(documentId, file, judul, onProgress);
  },

  addItemLink(documentId, externalUrl, judul = '') {
    return documentService.addItemLink(documentId, externalUrl, judul);
  },

  updateItemFile(itemId, file, judul, onProgress) {
    return documentService.updateItemFile(itemId, file, judul, onProgress);
  },

  updateItemLink(itemId, externalUrl, judul) {
    return documentService.updateItemLink(itemId, externalUrl, judul);
  },

  updateItemJudul(itemId, judul) {
    return documentService.updateItemJudul(itemId, judul);
  },

  deleteDocumentItem(itemId) {
    return documentService.deleteDocumentItem(itemId);
  },
};
