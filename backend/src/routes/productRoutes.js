const router = require("express").Router();
const { listProducts, getProductDetail } = require("../controllers/productController");
const { requireDB } = require("../middleware/validate");

router.get("/", requireDB, listProducts);
router.get("/:productId", requireDB, getProductDetail);

module.exports = router;
