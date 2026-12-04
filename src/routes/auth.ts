import { Router, Response } from 'express';
import pool from '../db';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';
import multer from 'multer';
import { uploadToCloudinary } from './auth';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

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
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: error?.message || 'Server error' });
  }
});

router.get('/:id', async (req, res: Response) => {
  try {
    const [rows]: any = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Produk tidak ditemukan' });
    res.json(rows[0]);
  } catch (error: any) {
    res.status(500).json({ message: error?.message || 'Server error' });
  }
});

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

      let gambar: string | null = null;
      if (req.file) {
        gambar = await uploadToCloudinary(req.file.buffer, 'toko_mainan/produk');
      }

      const [result]: any = await pool.query(
        'INSERT INTO products (nama, deskripsi, harga, stok, category_id, gambar) VALUES (?, ?, ?, ?, ?, ?)',
        [nama, deskripsi || null, Number(harga), Number(stok) || 0, Number(category_id), gambar]
      );

      res.status(201).json({
        message: 'Produk berhasil ditambah',
        id: result.insertId,
        gambar,
      });
    } catch (error: any) {
      console.error('Add Product Error:', error);
      res.status(500).json({ message: error?.message || 'Gagal menambah produk' });
    }
  }
);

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
      let gambar = old.gambar;
      if (req.file) {
        gambar = await uploadToCloudinary(req.file.buffer, 'toko_mainan/produk');
      }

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
    } catch (error: any) {
      console.error('Update Product Error:', error);
      res.status(500).json({ message: error?.message || 'Gagal update produk' });
    }
  }
);

router.delete('/:id', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const [result]: any = await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }
    res.json({ message: 'Produk berhasil dihapus' });
  } catch (error: any) {
    res.status(500).json({ message: error?.message || 'Gagal hapus produk' });
  }
});

export default router;