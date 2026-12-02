import { Router, Request, Response } from 'express';
import pool from '../db';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY nama ASC');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: 'Gagal mengambil kategori' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query('SELECT * FROM categories WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Kategori tidak ditemukan' });
    }
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { nama, deskripsi } = req.body;
    if (!nama) {
      return res.status(400).json({ message: 'Nama kategori wajib diisi' });
    }

    const [result]: any = await pool.query(
      'INSERT INTO categories (nama, deskripsi) VALUES (?, ?)',
      [nama, deskripsi || null]
    );

    res.status(201).json({ message: 'Kategori berhasil ditambahkan', id: result.insertId });
  } catch (error) {
    res.status(500).json({ message: 'Gagal menambah kategori' });
  }
});

router.put('/:id', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { nama, deskripsi } = req.body;
    await pool.query('UPDATE categories SET nama = ?, deskripsi = ? WHERE id = ?', [
      nama,
      deskripsi,
      req.params.id,
    ]);
    res.json({ message: 'Kategori berhasil diupdate' });
  } catch (error) {
    res.status(500).json({ message: 'Gagal update kategori' });
  }
});

router.delete('/:id', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await pool.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ message: 'Kategori berhasil dihapus' });
  } catch (error) {
    res.status(500).json({ message: 'Gagal hapus kategori' });
  }
});

export default router;