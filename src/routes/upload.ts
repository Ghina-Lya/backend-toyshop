import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';
import { uploadToCloudinary } from '../utils/uploadToCloudinary';

const router = Router();

router.post('/', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { gambar_base64 } = req.body;
    if (!gambar_base64) {
      return res.status(400).json({ message: 'Image data not found' });
    }
    const url = await uploadToCloudinary(String(gambar_base64), 'toko_mainan');
    res.json({ message: 'Upload successful', url });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: error?.message || 'Failed to upload image' });
  }
});

export default router;