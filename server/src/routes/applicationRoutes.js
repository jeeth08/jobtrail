const express = require('express');
const controller = require('../controllers/applicationController');
const validateObjectId = require('../middleware/validateObjectId');
const requireJsonBody = require('../middleware/requireJsonBody');

const router = express.Router();

// Runs before any route that has an :id parameter.
router.param('id', validateObjectId);

router.route('/').get(controller.listApplications).post(requireJsonBody, controller.createApplication);

// Must be declared BEFORE '/:id', otherwise "stats" would be treated as an id.
router.get('/stats', controller.getStats);

router
  .route('/:id')
  .get(controller.getApplication)
  .patch(requireJsonBody, controller.updateApplication)
  .delete(controller.deleteApplication);

module.exports = router;
