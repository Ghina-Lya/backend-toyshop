import { Router, Response } from 'express';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import cloudinary from '../config/cloudinary';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';

const router = Router();

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'toko_mainan',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  } as any,
});

const upload = multer({ storage });

router.post(
  '/',
  authMiddleware,
  adminMiddleware,
  upload.single('picure'),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'File gambar tidak ditemukan' });
      }

      res.json({
        message: 'Upload berhasil',
        url: req.file.path,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Gagal upload gambar' });
    }
  }
);

export default router;