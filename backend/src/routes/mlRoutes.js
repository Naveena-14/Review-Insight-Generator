const router = require("express").Router();
const {
  singleTextSchema,
  batchSchema,
  mlHealth,
  predictText,
  predictBatch,
  getModelMetrics,
} = require("../controllers/mlController");
const { validate } = require("../middleware/validate");

router.get("/health", mlHealth);
router.get("/metrics", getModelMetrics);
router.post("/predict", validate(singleTextSchema), predictText);
router.post("/predict/batch", validate(batchSchema), predictBatch);

module.exports = router;
