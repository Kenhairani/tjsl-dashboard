import api from './api';

export default {
  createDocumentType(payload) {
    return api.post('/documents/types', payload);
  },

  deleteDocumentType(documentTypeId, programId) {
    return api.delete(`/documents/types/${documentTypeId}`, {
      params: { programId },
    });
  },

  getProgramDocuments(programId) {
    return api.get(`/programs/${programId}/documents`);
  },

  getFile(documentId) {
    return api.get(`/documents/${documentId}/file`, {
      responseType: 'blob',
    });
  },

  uploadFile(programId, documentTypeId, file, onProgress) {
    const formData = new FormData();

    formData.append('documentTypeId', documentTypeId);
    formData.append('file', file);

    return api.post(
      `/programs/${programId}/documents/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },

        onUploadProgress: (event) => {
          if (onProgress && event.total) {
            onProgress(
              Math.round(
                (event.loaded / event.total) * 100
              )
            );
          }
        },
      }
    );
  },

  uploadLink(programId, documentTypeId, externalUrl) {
    return api.post(
      `/programs/${programId}/documents/link`,
      {
        documentTypeId,
        externalUrl,
      }
    );
  },

  replaceWithFile(documentId, file, onProgress) {
    const formData = new FormData();

    formData.append('file', file);

    return api.put(
      `/documents/${documentId}`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },

        onUploadProgress: (event) => {
          if (onProgress && event.total) {
            onProgress(
              Math.round(
                (event.loaded / event.total) * 100
              )
            );
          }
        },
      }
    );
  },

  replaceWithLink(documentId, externalUrl) {
    return api.put(
      `/documents/${documentId}`,
      {
        externalUrl,
      }
    );
  },

  deleteDocument(documentId) {
    return api.delete(
      `/documents/${documentId}`
    );
  },
};