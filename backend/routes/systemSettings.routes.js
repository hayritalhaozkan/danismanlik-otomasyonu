const express = require('express');
const { authenticateToken, isDepartmentHead } = require('../middleware/auth');
const {
  testDataApiConnection,
  getSystemApiSettings,
  updateDataApiUrl,
  resetDataApiUrl
} = require('../services/systemSettingsService');

const router = express.Router();

function requireDepartmentHead(req, res) {
  if (!isDepartmentHead(req.user)) {
    res.status(403).json({
      success: false,
      error: 'Sistem API ayarlarına yalnızca Bölüm Başkanları erişebilir.'
    });
    return false;
  }
  return true;
}

router.get('/api/v1/department-head/system-settings', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;
  try {
    const settings = await getSystemApiSettings();
    return res.status(200).json({ success: true, data: settings });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/department-head/system-settings/test-api', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;
  try {
    const result = await testDataApiConnection(req.body?.data_api_url);
    return res.status(200).json({
      success: true,
      message: 'API bağlantısı doğrulandı.',
      data: result
    });
  } catch (error) {
    return next(error);
  }
});

router.put('/api/v1/department-head/system-settings/data-api-url', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;
  try {
    const { settings, testResult } = await updateDataApiUrl(req.body?.data_api_url, req.user);
    return res.status(200).json({
      success: true,
      message: 'Veri API adresi test edildi ve kaydedildi.',
      data: settings,
      test: testResult
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/department-head/system-settings/reset-data-api-url', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;
  try {
    const settings = await resetDataApiUrl(req.user);
    return res.status(200).json({
      success: true,
      message: 'Veri API adresi varsayılan (.env) değere sıfırlandı.',
      data: settings
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
