const { handleApi } = require('../server.js');

module.exports = (req, res) => handleApi(req, res, '/api/generate-image');
