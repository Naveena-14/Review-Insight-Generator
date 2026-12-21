const router = require("express").Router();
const { getAspectInsights } = require("../controllers/aspectController");
const { requireDB } = require("../middleware/validate");

router.get("/", requireDB, getAspectInsights);

module.exports = router;
