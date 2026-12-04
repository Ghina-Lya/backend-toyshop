import { Router, Response } from 'express';
import multer from 'multer';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';
import { uploadToCloudinary } from '../utils/uploadToCloudinary';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

router.post(
  '/',
  authMiddleware,
  adminMiddleware,
  upload.single('gambar'),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.file) {
        return res
          .status(400)
          .json({ message: 'File gambar tidak ditemukan' });
      }

      const url = await uploadToCloudinary(
        req.file.buffer,
        'toko_mainan'
      );

      res.json({
        message: 'Upload berhasil',
        url,
      });
    } catch (error: any) {
      console.error(error);
      res
        .status(500)
        .json({ message: error?.message || 'Gagal upload gambar' });
    }
  }
);

export default router;