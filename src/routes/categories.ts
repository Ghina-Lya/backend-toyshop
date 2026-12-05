import { Router, Request, Response } from 'express';
import pool from '../db';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY nama ASC');
    res.json(rows);
  } catch {
    res.status(500).json({ message: 'Failed to get categories' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query('SELECT * FROM categories WHERE id = ?', [
      req.params.id,
    ]);
    if (rows.length === 0) return res.status(404).json({ message: 'Category not found' });
    res.json(rows[0]);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { nama, deskripsi } = req.body;
    if (!nama) return res.status(400).json({ message: 'Category name is required' });
    const [result]: any = await pool.query(
      'INSERT INTO categories (nama, deskripsi) VALUES (?, ?)',
      [nama, deskripsi || null]
    );
    res.status(201).json({ message: 'Category created', id: result.insertId });
  } catch {
    res.status(500).json({ message: 'Failed to create category' });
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
    res.json({ message: 'Category updated' });
  } catch {
    res.status(500).json({ message: 'Failed to update category' });
  }
});

router.delete('/:id', authMiddleware, adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await pool.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ message: 'Category deleted' });
  } catch {
    res.status(500).json({ message: 'Failed to delete category' });
  }
});

export default router;