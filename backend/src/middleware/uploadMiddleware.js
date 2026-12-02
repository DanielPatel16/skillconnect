const multer = require("multer");
const ApiError = require("../utils/ApiError");

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES_PER_REQUEST = 5;

// The browser-sent type is only a first filter. The real check is the file signature
// in imageStorage.js. Some tools send application/octet-stream, so it is allowed here.
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/octet-stream",
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES_PER_REQUEST,
    fields: 10,
    fieldSize: 20 * 1024,
    parts: 20,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new ApiError(400, "Only JPG, PNG and WebP images are allowed."));
    }
    return cb(null, true);
  },
});

const multerMessages = {
  LIMIT_FILE_SIZE: "Each image must be 5 MB or smaller.",
  LIMIT_FILE_COUNT: `You can upload up to ${MAX_FILES_PER_REQUEST} images at a time.`,
  LIMIT_UNEXPECTED_FILE: `Send up to ${MAX_FILES_PER_REQUEST} images using the field name "images".`,
};

// Turns upload problems into normal 400 errors instead of 500
const uploadPortfolioImages = (req, res, next) => {
  upload.array("images", MAX_FILES_PER_REQUEST)(req, res, (error) => {
    if (!error) {
      return next();
    }
    if (error.statusCode) {
      return next(error);
    }
    if (error instanceof multer.MulterError) {
      return next(new ApiError(400, multerMessages[error.code] || "Invalid upload request."));
    }
    return next(new ApiError(400, "Invalid upload request."));
  });
};

module.exports = { uploadPortfolioImages };