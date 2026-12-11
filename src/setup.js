import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { pool, query } from './db.js';

await pool.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
await query(
  `INSERT INTO users (name,email,password_hash,role) VALUES ('Admin',$1,$2,'admin') ON CONFLICT (email) DO NOTHING`,
  [ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 10)]);
if (!(await query('SELECT 1 FROM products LIMIT 1')).length) {
  await query(`INSERT INTO products (name,description,price,stock) VALUES
    ('Filter coffee powder','500 g, medium roast',320,40),
    ('Steel tumbler set','Tumbler and davara, set of 2',450,25),
    ('Cotton tote bag','Heavy canvas with inner pocket',249,60),
    ('Notebook','A5, 200 ruled pages',120,100)`);
}
console.log('Database ready');
await pool.end();
