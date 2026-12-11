import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, fail } from './db.js';

const session = (u) => ({
  token: jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '8h' }),
  user: { name: u.name, role: u.role }
});

export function requireAuth(req, res, next) {
  try {
    req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET);
    next();
  } catch {
    next(fail(401, 'Please log in'));
  }
}
export const requireAdmin = [requireAuth, (req, res, next) =>
  next(req.user.role === 'admin' ? undefined : fail(403, 'Admin access only'))];

export const authRoutes = Router();
authRoutes.post('/register', async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email) || !(password?.length >= 8))
    throw fail(400, 'Enter a name, a valid email and a password of 8+ characters');
  const [user] = await query(
    `INSERT INTO users (name,email,password_hash) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING *`,
    [name.trim(), email.toLowerCase(), await bcrypt.hash(password, 10)]);
  if (!user) throw fail(409, 'That email is already registered');
  res.status(201).json(session(user));
});
authRoutes.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  const [user] = await query('SELECT * FROM users WHERE email=$1', [String(email).toLowerCase()]);
  if (!user || !(await bcrypt.compare(String(password), user.password_hash)))
    throw fail(401, 'Wrong email or password');
  res.json(session(user));
});
