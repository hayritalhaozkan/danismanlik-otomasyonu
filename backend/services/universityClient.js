const { config } = require('../config');
const { UniversityApiClient } = require('../universityApi');

const universityApi = new UniversityApiClient(
  config.universityApiBaseUrl,
  config.universityAuthApiBaseUrl
);

module.exports = { universityApi };
