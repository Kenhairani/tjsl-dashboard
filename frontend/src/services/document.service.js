import api from './api';

function createUploadConfig(onProgress) {
  return {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    },
  };
}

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

  getPublications(params) {
    return api.get('/documents/publications', { params });
  },

  getFile(documentId) {
    return api.get(`/documents/${documentId}/file`, {
      responseType: 'blob',
    });
  },

  getItemFile(itemId) {
    return api.get(`/documents/items/${itemId}/file`, {
      responseType: 'blob',
    });
  },

  // --- Multi-Dokumen (DocumentItem) ---

  addItemFile(documentId, file, judul = '', onProgress) {
    const formData = new FormData();
    formData.append('sourceType', 'FILE');
    formData.append('file', file);
    if (judul !== undefined && judul !== null) {
      formData.append('judul', String(judul).trim());
    }

    return api.post(
      `/documents/${documentId}/items`,
      formData,
      createUploadConfig(onProgress),
    );
  },

  addItemLink(documentId, externalUrl, judul = '') {
    return api.post(`/documents/${documentId}/items`, {
      sourceType: 'LINK',
      externalUrl: String(externalUrl || '').trim(),
      judul: String(judul || '').trim(),
    });
  },

  updateItemFile(itemId, file, judul, onProgress) {
    const formData = new FormData();
    formData.append('sourceType', 'FILE');
    formData.append('file', file);
    if (judul !== undefined) {
      formData.append('judul', judul === null ? '' : String(judul).trim());
    }

    return api.put(
      `/documents/items/${itemId}`,
      formData,
      createUploadConfig(onProgress),
    );
  },

  updateItemLink(itemId, externalUrl, judul) {
    const payload = {
      sourceType: 'LINK',
      externalUrl: String(externalUrl || '').trim(),
    };
    if (judul !== undefined) {
      payload.judul = judul === null ? '' : String(judul).trim();
    }

    return api.put(`/documents/items/${itemId}`, payload);
  },

  updateItemJudul(itemId, judul) {
    return api.put(`/documents/items/${itemId}`, {
      judul: judul === null ? '' : String(judul || '').trim(),
    });
  },

  deleteDocumentItem(itemId) {
    return api.delete(`/documents/items/${itemId}`);
  },

  // --- Single-Slot Lama (Tetap dipertahankan untuk kompatibilitas) ---

  uploadFile(programId, documentTypeId, file, onProgress) {
    const formData = new FormData();
    formData.append('documentTypeId', documentTypeId);
    formData.append('file', file);

    return api.post(
      `/programs/${programId}/documents/upload`,
      formData,
      createUploadConfig(onProgress),
    );
  },

  uploadLink(programId, documentTypeId, externalUrl) {
    return api.post(`/programs/${programId}/documents/link`, {
      documentTypeId,
      externalUrl,
    });
  },

  replaceWithFile(documentId, file, onProgress) {
    const formData = new FormData();
    formData.append('file', file);

    return api.put(
      `/documents/${documentId}`,
      formData,
      createUploadConfig(onProgress),
    );
  },

  replaceWithLink(documentId, externalUrl) {
    return api.put(`/documents/${documentId}`, {
      externalUrl,
    });
  },

  deleteDocument(documentId) {
    return api.delete(`/documents/${documentId}`);
  },
};
