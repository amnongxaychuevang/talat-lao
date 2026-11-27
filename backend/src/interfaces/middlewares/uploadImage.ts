import multer from 'multer';
import { IMAGE_EXTENSIONS } from '../../infrastructure/storage/FileStorage';

// Kept in memory so a slip can be hashed (duplicate check) before it is written to disk.
const uploaderFor = (maxMb: number) => multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxMb * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_EXTENSIONS[file.mimetype]) return cb(null, true);
    cb(Object.assign(new Error('Only JPG, PNG or WEBP images are allowed'), { statusCode: 400 }));
  },
});

/** Product photos are resized on the server, so a full-size phone photo is fine. */
export const PRODUCT_PHOTO_MAX_MB = 15;

// Single image field; multer errors become a normal 400 and a missing file is refused.
// Slips and the QR stay at 5 MB (kept as they are); product photos may be bigger (see PRODUCT_PHOTO_MAX_MB).
const uploadImage = (field: string, maxMb = 5) => (req, res, next) => {
  uploaderFor(maxMb).single(field)(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? `Image must be ${maxMb} MB or smaller` : err.message;
      return res.status(400).json({ success: false, message });
    }
    if (!req.file) return res.status(400).json({ success: false, message: 'Please attach an image' });
    next();
  });
};

/** Same, but the picture may be left out (e.g. editing a banner's words only). */
export const uploadOptionalImage = (field: string, maxMb = 5) => (req, res, next) => {
  uploaderFor(maxMb).single(field)(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? `Image must be ${maxMb} MB or smaller` : err.message;
      return res.status(400).json({ success: false, message });
    }
    next();
  });
};

export default uploadImage;
