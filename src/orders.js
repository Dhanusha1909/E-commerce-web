import { Router } from 'express';
import { query, transaction, fail } from './db.js';
import { requireAuth, requireAdmin } from './auth.js';

export const orderRoutes = Router();

orderRoutes.post('/', requireAuth, async (req, res) => {
  const { items, address } = req.body ?? {};
  if (!address?.trim() || !Array.isArray(items) || !items.length ||
      !items.every(i => Number.isInteger(i?.productId) && Number.isInteger(i.quantity) && i.quantity > 0))
    throw fail(400, 'Add items and a delivery address');
  const wanted = new Map();
  for (const i of items) wanted.set(i.productId, (wanted.get(i.productId) || 0) + i.quantity);

  const order = await transaction(async (db) => {
    const { rows: [o] } = await db.query(
      'INSERT INTO orders (user_id,address) VALUES ($1,$2) RETURNING id', [req.user.id, address.trim()]);
    // Sorted ids avoid deadlocks; the conditional update prevents overselling
    for (const [id, qty] of [...wanted].sort((a, b) => a[0] - b[0])) {
      const { rows: [p] } = await db.query(
        'UPDATE products SET stock=stock-$1 WHERE id=$2 AND active AND stock>=$1 RETURNING price', [qty, id]);
      if (!p) throw fail(409, 'An item is out of stock or unavailable. Update your cart.');
      await db.query('INSERT INTO order_items VALUES ($1,$2,$3,$4)', [o.id, id, qty, p.price]);
    }
    const { rows: [done] } = await db.query(
      `UPDATE orders SET total=(SELECT SUM(price*quantity) FROM order_items WHERE order_id=$1)
       WHERE id=$1 RETURNING *`, [o.id]);
    return done;
  });
  res.status(201).json(order);
});

// Admins see every order, users see their own
orderRoutes.get('/', requireAuth, async (req, res) => {
  res.json(await query(
    `SELECT o.*, u.email,
       string_agg(p.name || ' × ' || i.quantity, ', ') AS items
     FROM orders o JOIN users u ON u.id=o.user_id
     JOIN order_items i ON i.order_id=o.id JOIN products p ON p.id=i.product_id
     WHERE $1 OR o.user_id=$2
     GROUP BY o.id, u.email ORDER BY o.id DESC`,
    [req.user.role === 'admin', req.user.id]));
});

orderRoutes.patch('/:id', requireAdmin, async (req, res) => {
  const { status } = req.body ?? {};
  if (!['placed', 'shipped', 'delivered', 'cancelled'].includes(status)) throw fail(400, 'Invalid status');
  await transaction(async (db) => {
    const { rowCount } = await db.query(
      `UPDATE orders SET status=$1 WHERE id=$2 AND status<>'cancelled'`, [status, req.params.id]);
    if (!rowCount) throw fail(409, 'Order not found or already cancelled');
    if (status === 'cancelled') await db.query(
      `UPDATE products p SET stock=p.stock+i.quantity FROM order_items i
       WHERE i.order_id=$1 AND i.product_id=p.id`, [req.params.id]);
  });
  res.status(204).end();
});
