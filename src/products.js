import { Router } from 'express';
import { query, fail } from './db.js';
import { requireAdmin } from './auth.js';

function fields(body = {}) {
  const { name, description = '' } = body;
  const price = Number(body.price), stock = Number(body.stock);
  if (!name?.trim() || !(price >= 0) || !Number.isInteger(stock) || stock < 0)
    throw fail(400, 'Name, price and whole-number stock are required');
  return [name.trim(), description, price, stock];
}

export const productRoutes = Router();
productRoutes.get('/', async (req, res) => {
  res.json(await query(
    'SELECT * FROM products WHERE active AND name ILIKE $1 ORDER BY id',
    [`%${req.query.search ?? ''}%`]));
});
productRoutes.post('/', requireAdmin, async (req, res) => {
  const [p] = await query(
    'INSERT INTO products (name,description,price,stock) VALUES ($1,$2,$3,$4) RETURNING *', fields(req.body));
  res.status(201).json(p);
});
productRoutes.put('/:id', requireAdmin, async (req, res) => {
  const [p] = await query(
    'UPDATE products SET name=$1,description=$2,price=$3,stock=$4 WHERE id=$5 AND active RETURNING *',
    [...fields(req.body), req.params.id]);
  if (!p) throw fail(404, 'Product not found');
  res.json(p);
});
// Soft delete keeps old orders intact
productRoutes.delete('/:id', requireAdmin, async (req, res) => {
  await query('UPDATE products SET active=FALSE WHERE id=$1', [req.params.id]);
  res.status(204).end();
});
