// Vercel serverless function: each person's data is stored under their own sync code (hashed).
const crypto = require('crypto');
const U = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const T = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const LEGACY = 'myplanner:data'; // the owner's earlier data, reachable with PLANNER_PASSCODE (optional)
const redis = (path, body) =>
  fetch(U + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + T }, body }).then((r) => r.json());

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!U || !T) return res.status(500).json({ error: 'Server not configured' });
  let code = '';
  try { code = decodeURIComponent(String(req.headers['x-passcode'] || '')); } catch (e) {}
  const owner = process.env.PLANNER_PASSCODE;
  let key;
  if (owner && code === owner) key = LEGACY;
  else if (code.length >= 10 && code.length <= 200)
    key = 'myplanner:u:' + crypto.createHash('sha256').update(code).digest('hex');
  else return res.status(401).json({ error: 'Invalid code' });
  try {
    if (req.method === 'GET') {
      const x = await redis('/get/' + key);
      return res.status(200).json(x.result ? JSON.parse(x.result) : null);
    }
    if (req.method === 'PUT') {
      const body = JSON.stringify(req.body || null);
      if (!req.body || Buffer.byteLength(body) > 2000000) return res.status(413).json({ error: 'Too large' });
      await redis('/set/' + key, body);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).end();
  } catch (e) {
    return res.status(502).json({ error: 'Storage error' });
  }
};
