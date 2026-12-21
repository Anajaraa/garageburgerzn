const { createSessionCookie, readJsonBody } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método não permitido' });
    return;
  }

  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'Servidor não configurado (ADMIN_SECRET ausente)' });
    return;
  }

  const { username, password } = readJsonBody(req);
  const adminUser = process.env.ADMIN_USER || 'guibobao';
  const adminPass = process.env.ADMIN_PASS || 'guibobao';

  if (username !== adminUser || password !== adminPass) {
    res.status(401).json({ error: 'Usuário ou senha inválidos' });
    return;
  }

  res.setHeader('Set-Cookie', createSessionCookie(secret));
  res.status(200).json({ ok: true });
};
