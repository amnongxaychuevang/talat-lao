import multer from 'multer';
import { IMAGE_EXTENSIONS } from '../../infrastructure/storage/FileStorage';

// Kept in memory so a slip can be hashed (duplicate check) before it is written to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_EXTENSIONS[file.mimetype]) return cb(null, true);
    cb(Object.assign(new Error('Only JPG, PNG or WEBP images are allowed'), { statusCode: 400 }));
  },
});

// Single image field; multer errors become a normal 400 and a missing file is refused.
const uploadImage = (field: string) => (req, res, next) => {
  upload.single(field)(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5 MB or smaller' : err.message;
      return res.status(400).json({ success: false, message });
    }
    if (!req.file) return res.status(400).json({ success: false, message: 'Please attach an image' });
    next();
  });
};

export default uploadImage;
