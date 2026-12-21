const router = require("express").Router();
const multer = require("multer");
const {
  createReviewSchema,
  updateReviewSchema,
  listReviews,
  getReview,
  createReview,
  updateReview,
  deleteReview,
  uploadReviewsCsv,
  analyzeSingleReviewSentiment,
} = require("../controllers/reviewController");
const { requireDB, validate } = require("../middleware/validate");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype === "text/csv" ||
      file.mimetype === "application/vnd.ms-excel" ||
      file.originalname.toLowerCase().endsWith(".csv");
    if (!ok) {
      const err = new Error("Only .csv files are accepted.");
      err.statusCode = 400;
      err.code = "INVALID_FILE_TYPE";
      return cb(err);
    }
    return cb(null, true);
  },
});

router.use(requireDB);

router.get("/", listReviews);
router.post("/upload-csv", upload.single("file"), uploadReviewsCsv);
router.post("/", validate(createReviewSchema), createReview);
router.get("/:reviewId", getReview);
router.put("/:reviewId", validate(updateReviewSchema), updateReview);
router.delete("/:reviewId", deleteReview);
router.post("/:reviewId/analyze", analyzeSingleReviewSentiment);

module.exports = router;
