import express from 'express';
import { fileURLToPath } from 'node:url';
import { authRoutes } from './auth.js';
import { productRoutes } from './products.js';
import { orderRoutes } from './orders.js';

if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in .env');
const app = express();
app.use(express.json());
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`http://localhost:${port}`));
