import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import multer from 'multer';
import cloudinary from '../config/cloudinary';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'rahasia_toy_shop_123';

export const uploadToCloudinary = (fileBuffer: Buffer, folderName: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: folderName,
        resource_type: 'image',
        transformation: [{ width: 800, crop: 'limit', quality: 'auto' }],
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result) return reject(new Error('Gagal mendapatkan URL dari Cloudinary'));
        resolve(result.secure_url);
      }
    );
    uploadStream.end(fileBuffer);
  });
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 }, 
});

router.post('/register', upload.single('foto_profil'), async (req: Request, res: Response) => {
  try {
    const { nama, email, password } = req.body;
    let foto_profil: string | null = null;

    if (!nama || !email || !password) {
      return res.status(400).json({ message: 'Nama, email, dan password wajib diisi' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password minimal 6 karakter' });
    }

    const [existing]: any = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Email sudah terdaftar' });
    }

    if (req.file) {
      foto_profil = await uploadToCloudinary(req.file.buffer, 'toko_mainan/profil');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result]: any = await pool.query(
      'INSERT INTO users (nama, email, password, role, foto_profil) VALUES (?, ?, ?, ?, ?)',
      [nama, email, hashedPassword, 'customer', foto_profil]
    );

    const token = jwt.sign({ id: result.insertId, role: 'customer' }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      message: 'Registrasi berhasil',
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
    console.error('Error Register:', error);
    res.status(500).json({ 
      message: error?.message || 'Server error saat register' 
    });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email dan password wajib diisi' });
    }

    const [rows]: any = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Email atau password salah' });
    }

    const user = rows[0];
    let isMatch = false;
    if (user.password && String(user.password).startsWith('$2')) {
      isMatch = await bcrypt.compare(password, user.password);
    } else {
      isMatch = password === user.password;
    }

    if (!isMatch) {
      return res.status(401).json({ message: 'Email atau password salah' });
    }

    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      message: 'Login berhasil',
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
    console.error('Login Error:', error);
    res.status(500).json({ message: error?.message || 'Server error saat login' });
  }
});

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const [rows]: any = await pool.query(
      'SELECT id, nama, email, role, foto_profil, created_at FROM users WHERE id = ?',
      [req.user?.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/profile', authMiddleware, upload.single('foto_profil'), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { nama } = req.body;

    const [rows]: any = await pool.query('SELECT * FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }

    const old = rows[0];
    const newNama = nama || old.nama;
    let newFoto = old.foto_profil;

    if (req.file) {
      newFoto = await uploadToCloudinary(req.file.buffer, 'toko_mainan/profil');
    }

    await pool.query('UPDATE users SET nama = ?, foto_profil = ? WHERE id = ?', [
      newNama,
      newFoto,
      userId,
    ]);

    res.json({
      message: 'Profil berhasil diupdate',
      user: {
        id: userId,
        nama: newNama,
        email: old.email,
        role: old.role,
        foto_profil: newFoto,
      },
    });
  } catch (error: any) {
    console.error('Update Profile Error:', error);
    res.status(500).json({ message: error?.message || 'Gagal update profil' });
  }
});

export default router;