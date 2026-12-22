const express = require('express');
const router = express.Router();

const {
  createDocumentType,
  deleteDocumentType,
  getDocumentFile,
  getPublications,
  updateDocument,
  deleteDocument,
} = require('../controllers/document.controller');
const authenticate = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/role.middleware');
const upload = require('../config/multer');

router.get('/publications', authenticate, getPublications);
router.get('/:id/file', authenticate, getDocumentFile);

router.use(authenticate, requireAdmin);

router.post('/types', createDocumentType);
router.delete('/types/:id', deleteDocumentType);

router.put('/:id', upload.single('file'), updateDocument);
router.delete('/:id', deleteDocument);

module.exports = router;
