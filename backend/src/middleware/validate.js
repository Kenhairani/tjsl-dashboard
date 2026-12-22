const { validationResult } = require('express-validator');
const { error: sendError } = require('../utils/apiResponse');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((e) => ({
      field: e.path,
      message: e.msg,
    }));
    return sendError(res, 400, 'Data yang dikirim tidak valid', formatted);
  }
  next();
}

module.exports = validate;
