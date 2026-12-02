const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ApiError = require("./ApiError");

// backend/uploads/portfolio
const UPLOAD_ROOT = path.join(__dirname, "..", "..", "uploads");
const PORTFOLIO_DIR = path.join(UPLOAD_ROOT, "portfolio");
const PORTFOLIO_URL = "/uploads/portfolio";

// Only names we generate ourselves are ever deleted
const FILE_NAME_PATTERN = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

fs.mkdirSync(PORTFOLIO_DIR, { recursive: true });

// Looks at the first bytes of the file, not at the name the browser sent
const detectImageExtension = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.subarray(0, 8).equals(pngSignature)) {
    return "png";
  }
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
};

// Checks every uploaded file. Nothing is written to disk here.
const validateImageFiles = (files) =>
  files.map((file) => {
    const extension = detectImageExtension(file.buffer);
    if (!extension) {
      throw new ApiError(400, "Only real JPG, PNG or WebP images are allowed.");
    }
    return { buffer: file.buffer, extension };
  });

const removeImages = async (fileNames) => {
  for (const fileName of fileNames) {
    if (typeof fileName !== "string" || !FILE_NAME_PATTERN.test(fileName)) {
      continue;
    }
    try {
      await fs.promises.unlink(path.join(PORTFOLIO_DIR, fileName));
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.warn(`Could not delete file ${fileName}: ${error.message}`);
      }
    }
  }
};

// Saves checked files with random names. If one fails, the ones already saved are removed.
const saveImages = async (checkedFiles) => {
  const saved = [];
  try {
    for (const file of checkedFiles) {
      const fileName = `${crypto.randomUUID()}.${file.extension}`;
      await fs.promises.writeFile(path.join(PORTFOLIO_DIR, fileName), file.buffer, {
        flag: "wx",
      });
      // publicId holds the file name so we can delete the file later
      saved.push({ url: `${PORTFOLIO_URL}/${fileName}`, publicId: fileName });
    }
  } catch (error) {
    await removeImages(saved.map((image) => image.publicId));
    throw error;
  }
  return saved;
};

module.exports = {
  validateImageFiles,
  saveImages,
  removeImages,
};