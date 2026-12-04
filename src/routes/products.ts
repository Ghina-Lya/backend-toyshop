import { Router, Response } from 'express';
import multer from 'multer';
import pool from '../db';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';
import { uploadToCloudinary } from '../utils/uploadToCloudinary';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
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
    res.status(500).json({ message: error?.message || 'Server error' });
  }
});

router.get('/:id', async (req, res: Response) => {
  try {
    const [rows]: any = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Product not found' });
    res.json(rows[0]);
  } catch (error: any) {
    res.status(500).json({ message: error?.message || 'Server error' });
  }
});

router.post('/', authMiddleware, adminMiddleware, upload.single('gambar'), async (req: AuthRequest, res: Response) => {
  try {
    const { nama, deskripsi, harga, stok, category_id } = req.body;
    if (!nama || !harga || !category_id) {
      return res.status(400).json({ message: 'Name, price, and category are required' });
    }
    const price = Number(harga);
    if (!Number.isFinite(price) || price <= 0 || price > 999999999) {
      return res.status(400).json({ message: 'Invalid price (max 999,999,999)' });
    }

    let gambar: string | null = null;
    if (req.file) {
      gambar = await uploadToCloudinary(req.file.buffer, 'toko_mainan/produk');
    }

    const [result]: any = await pool.query(
      'INSERT INTO products (nama, deskripsi, harga, stok, category_id, gambar) VALUES (?, ?, ?, ?, ?, ?)',
      [nama, deskripsi || null, price, Number(stok) || 0, Number(category_id), gambar]
    );

    res.status(201).json({ message: 'Product created successfully', id: result.insertId, gambar });
  } catch (error: any) {
    console.error('Add product error:', error);
    res.status(500).json({ message: error?.message || 'Failed to create product' });
  }
});

router.put('/:id', authMiddleware, adminMiddleware, upload.single('gambar'), async (req: AuthRequest, res: Response) => {
  try {
    const [existing]: any = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ message: 'Product not found' });

    const old = existing[0];
    const { nama, deskripsi, harga, stok, category_id } = req.body;
    let gambar = old.gambar;
    if (req.file) {
      gambar = await uploadToCloudinary(req.file.buffer, 'toko_mainan/produk');
    }

    const price = harga != null ? Number(harga) : old.harga;
    if (!Number.isFinite(Number(price)) || Number(price) <= 0 || Number(price) > 999999999) {
      return res.status(400).json({ message: 'Invalid price (max 999,999,999)' });
    }

    await pool.query(
      'UPDATE products SET nama=?, deskripsi=?, harga=?, stok=?, category_id=?, gambar=? WHERE id=?',
      [
        nama ?? old.nama,
        deskripsi ?? old.deskripsi,
        price,
        stok != null ? Number(stok) : old.stok,
        category_id != null ? Number(category_id) : old.category_id,
        gambar,
        req.params.id,
      ]
    );
    res.json({ message: 'Product updated successfully', gambar });
  } catch (error: any) {
    console.error('Update product error:', error);
    res.status(500).json({ message: error?.message || 'Failed to update product' });
  }
});

router.delete('/:id', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const [result]: any = await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ message: error?.message || 'Failed to delete product' });
  }
});

export default router;