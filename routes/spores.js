const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/sporesController');

// NOTE: /search and /filter/* must come BEFORE /:scientificName
// to prevent Express matching them as a scientific name parameter.

// Search
router.get('/search',                  ctrl.searchSpores);

// Filter by safety level
router.get('/filter/safety/:safetyLevel', ctrl.getSporesBySafety);

// Calculate spread (pure math, no DB)
router.post('/calculate/spread',       ctrl.calculateSpread);

// CRUD
router.get('/',                        ctrl.getAllSpores);
router.get('/:scientificName',         ctrl.findSpore);
router.get('/:scientificName/details', ctrl.getSporeDetails);
router.post('/',                       ctrl.addSpore);
router.put('/:scientificName',         ctrl.updateSpore);
router.delete('/:scientificName',      ctrl.removeSpore);

module.exports = router;
