// Vercel serverless function: accounts (username + 6-digit PIN) and each account's plan data, stored in Upstash Redis.
const crypto = require('crypto');
const U = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const T = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const MAX = 2000000;
const redis = (path, body) =>
  fetch(U + path, { method: body === undefined ? 'GET' : 'POST', headers: { Authorization: 'Bearer ' + T }, body }).then((r) => r.json());
const dec = (v) => { try { return decodeURIComponent(String(v || '')); } catch (e) { return ''; } };
const hashPin = (pin, salt) => crypto.scryptSync(pin, salt, 32).toString('hex');
const newRec = (pin) => { const s = crypto.randomBytes(16).toString('hex'); return { s, h: hashPin(pin, s) }; };
const samePin = (rec, pin) => {
  const a = Buffer.from(hashPin(pin, rec.s), 'hex'), b = Buffer.from(rec.h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!U || !T) return res.status(500).json({ error: 'Server not configured' });
  const user = dec(req.headers['x-user']).trim().toLowerCase();
  const pin = dec(req.headers['x-pin']);
  const act = (req.query && req.query.act) || '';
  if (!/^[a-z0-9_]{3,20}$/.test(user) || !/^\d{6}$/.test(pin)) return res.status(400).json({ error: 'bad' });
  const AK = 'myplanner:acct:' + user, DK = 'myplanner:data:' + user, FK = 'myplanner:fail:' + user;
  try {
    if (req.method === 'POST' && act === 'register') {
      const body = req.body || {};
      let data = body.data && body.data.weeks ? body.data : null;
      const oldCode = String(body.old || '');
      const oldKey = /^\d{6}$/.test(oldCode) ? 'myplanner:u:' + crypto.createHash('sha256').update(oldCode).digest('hex') : null;
      if (data && JSON.stringify(data).length > MAX) return res.status(413).json({ error: 'Too large' });
      if ((await redis('/setnx/' + AK, JSON.stringify(newRec(pin)))).result !== 1) return res.status(409).json({ error: 'taken' });
      if (oldKey) {
        const o = (await redis('/get/' + oldKey)).result;
        if (o) {
          const od = JSON.parse(o);
          if (!data || (od.at || 0) > (data.at || 0)) data = od;
          await redis('/del/' + oldKey); // the old code's copy is removed once its data has moved
        }
      }
      if (data) await redis('/set/' + DK, JSON.stringify(data));
      return res.status(200).json({ ok: true, data });
    }

    // everything below needs a correct PIN; too many wrong tries lock the account for 15 minutes
    const fails = Number((await redis('/get/' + FK)).result || 0);
    if (fails >= 8) return res.status(429).json({ error: 'locked' });
    const a = (await redis('/get/' + AK)).result;
    if (!a) return res.status(404).json({ error: 'nouser' });
    if (!samePin(JSON.parse(a), pin)) {
      const n = (await redis('/incr/' + FK)).result;
      if (n === 1) await redis('/expire/' + FK + '/900');
      return res.status(401).json({ error: 'pin' });
    }
    if (fails) await redis('/del/' + FK);

    if (req.method === 'GET') {
      const x = (await redis('/get/' + DK)).result;
      return res.status(200).json(x ? JSON.parse(x) : null);
    }
    if (req.method === 'PUT') {
      const body = JSON.stringify(req.body || null);
      if (!req.body || Buffer.byteLength(body) > MAX) return res.status(413).json({ error: 'Too large' });
      await redis('/set/' + DK, body);
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'POST' && act === 'pin') {
      const np = String((req.body || {}).pin || '');
      if (!/^\d{6}$/.test(np)) return res.status(400).json({ error: 'bad' });
      await redis('/set/' + AK, JSON.stringify(newRec(np)));
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      await redis('/del/' + AK); await redis('/del/' + DK); await redis('/del/' + FK);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).end();
  } catch (e) {
    return res.status(502).json({ error: 'Storage error' });
  }
};
