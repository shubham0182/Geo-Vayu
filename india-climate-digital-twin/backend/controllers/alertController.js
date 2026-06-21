const pool = require('../config/db');

exports.getAlerts = async (req, res) => {
  try {
    const { state, active } = req.query;
    let query = 'SELECT * FROM alerts WHERE 1=1';
    let params = [];
    let idx = 1;

    if (state) {
      query += ` AND state = $${idx++}`;
      params.push(state);
    }
    if (active === 'true') {
      query += ' AND is_active = true';
    }

    query += ' ORDER BY created_at DESC LIMIT 50';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get alerts error:', err);
    res.status(500).json({ error: 'Failed to fetch alerts.' });
  }
};

exports.createAlert = async (req, res) => {
  try {
    const { alert_type, severity, title, description, state, district, expires_at } = req.body;

    const result = await pool.query(
      `INSERT INTO alerts (alert_type, severity, title, description, state, district, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [alert_type, severity, title, description, state, district, expires_at]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create alert error:', err);
    res.status(500).json({ error: 'Failed to create alert.' });
  }
};

exports.dismissAlert = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('UPDATE alerts SET is_active = false WHERE id = $1', [id]);
    res.json({ message: 'Alert dismissed.' });
  } catch (err) {
    console.error('Dismiss alert error:', err);
    res.status(500).json({ error: 'Failed to dismiss alert.' });
  }
};
