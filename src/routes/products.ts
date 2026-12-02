import { Router, Response } from 'express';
import pool from '../db';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import cloudinary from '../config/cloudinary';

const router = Router();

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'toko_mainan/produk',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  } as any,
});
const upload = multer({ storage });

// GET semua / filter kategori
router.get('/', async (req, res: Response) => {
  try {
    const { category_id } = req.query;
    let query = 'SELECT * FROM products';
    const params: any[] = [];
    if (category_id) {
      query += ' WHERE category_id = ?';
      params.push(category_id);
    }
    query += ' ORDER BY id DESC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET detail
router.get('/:id', async (req, res: Response) => {
  try {
    const [rows]: any = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Produk tidak ditemukan' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// CREATE (admin) + gambar
router.post(
  '/',
  authMiddleware,
  adminMiddleware,
  upload.single('gambar'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { nama, deskripsi, harga, stok, category_id } = req.body;
      if (!nama || !harga || !category_id) {
        return res.status(400).json({ message: 'Nama, harga, dan kategori wajib diisi' });
      }

      const gambar = req.file ? (req.file as any).path : null;

      const [result]: any = await pool.query(
        'INSERT INTO products (nama, deskripsi, harga, stok, category_id, gambar) VALUES (?, ?, ?, ?, ?, ?)',
        [nama, deskripsi || null, Number(harga), Number(stok) || 0, Number(category_id), gambar]
      );

      res.status(201).json({
        message: 'Produk berhasil ditambah',
        id: result.insertId,
        gambar,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Gagal menambah produk' });
    }
  }
);

// UPDATE (admin) + gambar opsional
router.put(
  '/:id',
  authMiddleware,
  adminMiddleware,
  upload.single('gambar'),
  async (req: AuthRequest, res: Response) => {
    try {
      const productId = req.params.id;
      const { nama, deskripsi, harga, stok, category_id } = req.body;

      const [existing]: any = await pool.query('SELECT * FROM products WHERE id = ?', [productId]);
      if (existing.length === 0) {
        return res.status(404).json({ message: 'Produk tidak ditemukan' });
      }

      const old = existing[0];
      const gambar = req.file ? (req.file as any).path : old.gambar;

      await pool.query(
        'UPDATE products SET nama=?, deskripsi=?, harga=?, stok=?, category_id=?, gambar=? WHERE id=?',
        [
          nama ?? old.nama,
          deskripsi ?? old.deskripsi,
          harga != null ? Number(harga) : old.harga,
          stok != null ? Number(stok) : old.stok,
          category_id != null ? Number(category_id) : old.category_id,
          gambar,
          productId,
        ]
      );

      res.json({ message: 'Produk berhasil diupdate', gambar });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Gagal update produk' });
    }
  }
);

// DELETE
router.delete('/:id', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const [result]: any = await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }
    res.json({ message: 'Produk berhasil dihapus' });
  } catch (error) {
    res.status(500).json({ message: 'Gagal hapus produk' });
  }
});

export default router;