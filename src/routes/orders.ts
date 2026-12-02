import { Router, Response } from 'express';
import pool from '../db';
import { authMiddleware, AuthRequest } from '../middlewares/authMiddleware';

const router = Router();

// ===================== CHECKOUT =====================
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  const connection = await pool.getConnection();

  try {
    const userId = req.user?.id;

    console.log('=== CHECKOUT ===');
    console.log('User:', req.user);
    console.log('Body:', req.body);

    if (!userId) {
      return res.status(401).json({ message: 'User tidak valid / token rusak' });
    }

    // Support 2 format body:
    // 1. { product_id, quantity }
    // 2. { items: [{ product_id, jumlah }] }
    let items = req.body.items;

    if (!items && req.body.product_id) {
      items = [{
        product_id: req.body.product_id,
        jumlah: req.body.quantity || req.body.jumlah || 1,
      }];
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Items order tidak boleh kosong' });
    }

    await connection.beginTransaction();

    let totalHarga = 0;
    const processedItems: any[] = [];

    for (const item of items) {
      const productId = item.product_id;
      const qty = Number(item.jumlah || item.quantity || 1);

      const [prodRows]: any = await connection.query(
        'SELECT * FROM products WHERE id = ?',
        [productId]
      );

      if (prodRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: `Produk ID ${productId} tidak ditemukan` });
      }

      const product = prodRows[0];

      if (product.stok < qty) {
        await connection.rollback();
        return res.status(400).json({ message: `Stok ${product.nama} tidak cukup` });
      }

      totalHarga += Number(product.harga) * qty;

      processedItems.push({
        product_id: productId,
        jumlah: qty,
        harga_satuan: product.harga,
      });
    }

    // Simpan order
    const [orderResult]: any = await connection.query(
      'INSERT INTO orders (user_id, total_harga) VALUES (?, ?)',
      [userId, totalHarga]
    );

    const orderId = orderResult.insertId;

    // Simpan item + kurangi stok
    for (const item of processedItems) {
      await connection.query(
        'INSERT INTO order_items (order_id, product_id, jumlah, harga_satuan) VALUES (?, ?, ?, ?)',
        [orderId, item.product_id, item.jumlah, item.harga_satuan]
      );

      await connection.query(
        'UPDATE products SET stok = stok - ? WHERE id = ?',
        [item.jumlah, item.product_id]
      );
    }

    await connection.commit();

    return res.status(201).json({
      message: 'Order successfully created',
      order_id: orderId,
      total_harga: totalHarga,
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error Checkout:', error);
    return res.status(500).json({ message: 'Server error while making an order' });
  } finally {
    connection.release();
  }
});

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;

    console.log('=== GET ORDERS ===');
    console.log('User:', req.user);

    if (!userId) {
      return res.status(401).json({ message: 'User tidak valid' });
    }

    let query = `
      SELECT o.*, u.nama AS nama_user, u.email AS email_user
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
    `;
    const params: any[] = [];

    // Customer hanya lihat punya sendiri
    if (userRole !== 'admin') {
      query += ' WHERE o.user_id = ?';
      params.push(userId);
    }

    query += ' ORDER BY o.id DESC';

    const [orders]: any = await pool.query(query, params);

    // Ambil item setiap order
    for (const order of orders) {
      const [items]: any = await pool.query(
        `SELECT oi.*, p.nama AS produk_nama, p.gambar AS produk_gambar
         FROM order_items oi
         LEFT JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id = ?`,
        [order.id]
      );
      order.items = items;
    }

    res.json(orders);
  } catch (error) {
    console.error('Error get orders:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;