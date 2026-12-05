import { Router, Response } from 'express';
import multer from 'multer';
import { uploadToCloudinary } from '../utils/uploadToCloudinary';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';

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
      let url: string;

      if (req.file?.buffer) {
        url = await uploadToCloudinary(req.file.buffer, 'toko_mainan');
      } else if (req.body?.gambar_base64 && String(req.body.gambar_base64).length > 20) {
        url = await uploadToCloudinary(String(req.body.gambar_base64), 'toko_mainan');
      } else {
        return res.status(400).json({ message: 'File gambar tidak ditemukan' });
      }

      res.json({
        message: 'Upload berhasil',
        url,
      });
    } catch (error: any) {
      console.error('Upload Error:', error);
      res.status(500).json({
        message: error?.message || error?.error?.message || 'Gagal upload gambar',
      });
    }
  }
);

export default router;