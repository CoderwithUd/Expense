require('dotenv').config();
const express = require('express');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
});

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const todayIST = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD

const addDays = (iso, n) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Add expense
app.post('/api/expenses', async (req, res) => {
  try {
    const { category, amount, note, date } = req.body;
    const amt = Number(amount);
    if (!category || !(amt > 0)) return res.status(400).json({ error: 'category aur amount chahiye' });
    const spentOn = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : todayIST();
    const r = await pool.query(
      'INSERT INTO expenses (category, amount, note, spent_on) VALUES ($1,$2,$3,$4) RETURNING id',
      [category, amt, note || null, spentOn]
    );
    res.json({ id: r.rows[0].id });
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

// Delete expense
app.delete('/api/expenses/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM expenses WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Dashboard summary for a month (?month=YYYY-MM)
app.get('/api/summary', async (req, res) => {
  try {
    const today = todayIST();
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : today.slice(0, 7);
    const start = month + '-01';
    const [y, m] = month.split('-').map(Number);
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;

    const monthRows = (await pool.query(
      `SELECT id, category, amount::float AS amount, note, to_char(spent_on,'YYYY-MM-DD') AS date
       FROM expenses WHERE spent_on >= $1 AND spent_on < $2 ORDER BY spent_on DESC, id DESC`,
      [start, next]
    )).rows;

    // Aaj aur is hafte ka total (hamesha asli aaj ke hisaab se, Monday se start)
    const dow = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7;
    const weekStart = addDays(today, -dow);
    const tw = (await pool.query(
      `SELECT COALESCE(SUM(amount) FILTER (WHERE spent_on = $1),0)::float AS today,
              COALESCE(SUM(amount) FILTER (WHERE spent_on >= $2),0)::float AS week
       FROM expenses WHERE spent_on >= $2 AND spent_on <= $1`,
      [today, weekStart]
    )).rows[0];

    const total = monthRows.reduce((s, r) => s + r.amount, 0);
    const byCat = {};
    monthRows.forEach(r => { byCat[r.category] = (byCat[r.category] || 0) + r.amount; });

    res.json({
      month, today: tw.today, week: tw.week, total,
      categories: Object.entries(byCat).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
      expenses: monthRows,
    });
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

(async () => {
  await pool.query(`CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    category TEXT NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    note TEXT,
    spent_on DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log('Chal raha hai: http://localhost:' + port));
})().catch(e => { console.error('DB connect error:', e.message); process.exit(1); });
