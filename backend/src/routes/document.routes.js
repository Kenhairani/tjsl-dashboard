const express = require('express');
const router = express.Router();

const {
  createDocumentType,
  deleteDocumentType,
  getDocumentFile,
  getDocumentItemFile,
  getPublications,
  updateDocument,
  deleteDocument,
  addDocumentItem,
  updateDocumentItem,
  deleteDocumentItem,
} = require('../controllers/document.controller');
const authenticate = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/role.middleware');
const upload = require('../config/multer');

// Read routes (Admin & User biasa)
router.get('/publications', authenticate, getPublications);
router.get('/items/:itemId/file', authenticate, getDocumentItemFile);
router.get('/:id/file', authenticate, getDocumentFile);

// Admin-only routes
router.use(authenticate, requireAdmin);

router.post('/types', createDocumentType);
router.delete('/types/:id', deleteDocumentType);

// Multi-dokumen (DocumentItem)
router.post('/:id/items', upload.single('file'), addDocumentItem);
router.put('/items/:itemId', upload.single('file'), updateDocumentItem);
router.delete('/items/:itemId', deleteDocumentItem);

// Single-slot lama (tetap dipertahankan untuk kompatibilitas)
router.put('/:id', upload.single('file'), updateDocument);
router.delete('/:id', deleteDocument);

module.exports = router;
