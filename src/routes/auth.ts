import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import pool from '../db';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { uploadToCloudinary } from '../utils/uploadToCloudinary';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'rahasia_toy_shop_123';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
});

async function resolvePhoto(req: Request): Promise<string | null> {
  if (req.file?.buffer) {
    return uploadToCloudinary(req.file.buffer, 'toko_mainan/profil');
  }
  const b64 = req.body?.foto_profil_base64;
  if (b64 && String(b64).length > 20) {
    return uploadToCloudinary(String(b64), 'toko_mainan/profil');
  }
  return null;
}

router.post('/register', upload.single('foto_profil'), async (req: Request, res: Response) => {
  try {
    const { nama, email, password } = req.body;

    if (!nama || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const [existing]: any = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Email is already registered' });
    }

    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      if (req.file || req.body?.foto_profil_base64) {
        return res.status(500).json({
          message: 'Cloudinary env is missing on server. Set CLOUDINARY_CLOUD_NAME, API_KEY, API_SECRET on Vercel.',
        });
      }
    }

    const foto_profil = await resolvePhoto(req);

    const hashed = await bcrypt.hash(password, 10);
    const [result]: any = await pool.query(
      'INSERT INTO users (nama, email, password, role, foto_profil) VALUES (?, ?, ?, ?, ?)',
      [nama, email, hashed, 'customer', foto_profil]
    );

    const token = jwt.sign({ id: result.insertId, role: 'customer' }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: result.insertId,
        nama,
        email,
        role: 'customer',
        foto_profil,
      },
    });
  } catch (error: any) {
    console.error('Register error:', error);
    res.status(500).json({
      message: error?.message || error?.error?.message || 'Server error',
    });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const [rows]: any = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const user = rows[0];
    let ok = false;
    if (user.password && String(user.password).startsWith('$2')) {
      ok = await bcrypt.compare(password, user.password);
    } else {
      ok = password === user.password;
    }
    if (!ok) return res.status(401).json({ message: 'Invalid email or password' });

    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        nama: user.nama,
        email: user.email,
        role: user.role,
        foto_profil: user.foto_profil,
      },
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ message: error?.message || 'Server error' });
  }
});

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const [rows]: any = await pool.query(
      'SELECT id, nama, email, role, foto_profil, created_at FROM users WHERE id = ?',
      [req.user?.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'User not found' });
    res.json(rows[0]);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/profile', authMiddleware, upload.single('foto_profil'), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { nama } = req.body;

    const [rows]: any = await pool.query('SELECT * FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) return res.status(404).json({ message: 'User not found' });

    const old = rows[0];
    const newNama = nama || old.nama;
    let newFoto = old.foto_profil;

    if (req.file?.buffer || (req.body?.foto_profil_base64 && String(req.body.foto_profil_base64).length > 20)) {
      newFoto = await resolvePhoto(req);
    }

    await pool.query('UPDATE users SET nama = ?, foto_profil = ? WHERE id = ?', [
      newNama,
      newFoto,
      userId,
    ]);

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: userId,
        nama: newNama,
        email: old.email,
        role: old.role,
        foto_profil: newFoto,
      },
    });
  } catch (error: any) {
    console.error('Update profile error:', error);
    res.status(500).json({
      message: error?.message || error?.error?.message || 'Failed to update profile',
    });
  }
});

export default router;