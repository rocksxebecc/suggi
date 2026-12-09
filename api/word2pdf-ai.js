const { handleApi } = require('../server.js');

module.exports = (req, res) => handleApi(req, res, '/api/word2pdf-ai');
