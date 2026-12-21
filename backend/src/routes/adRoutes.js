const router = require("express").Router();
const {
  generateAdSchema,
  saveAdSchema,
  updateAdSchema,
  getProductEvidence,
  generateAd,
  listAds,
  saveAd,
  updateAd,
  deleteAd,
} = require("../controllers/adController");
const { requireDB, validate } = require("../middleware/validate");

router.use(requireDB);

router.get("/", listAds);
router.get("/evidence/:productId", getProductEvidence);
router.post("/generate", validate(generateAdSchema), generateAd);
router.post("/", validate(saveAdSchema), saveAd);
router.put("/:id", validate(updateAdSchema), updateAd);
router.delete("/:id", deleteAd);

module.exports = router;
