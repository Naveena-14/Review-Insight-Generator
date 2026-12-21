const router = require("express").Router();

router.use("/health", require("./healthRoutes"));
router.use("/dashboard", require("./dashboardRoutes"));
router.use("/products", require("./productRoutes"));
router.use("/reviews", require("./reviewRoutes"));
router.use("/aspects", require("./aspectRoutes"));
router.use("/ads", require("./adRoutes"));
router.use("/ml", require("./mlRoutes"));

module.exports = router;
