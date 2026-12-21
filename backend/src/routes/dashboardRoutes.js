const router = require("express").Router();
const { getDashboard, getProductOptions } = require("../controllers/dashboardController");
const { requireDB } = require("../middleware/validate");

router.get("/", requireDB, getDashboard);
router.get("/product-options", requireDB, getProductOptions);

module.exports = router;
