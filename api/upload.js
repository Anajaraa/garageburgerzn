const { put } = require('@vercel/blob');
const { isAuthenticated, readJsonBody } = require('../lib/auth');

const MAX_BYTES = 3 * 1024 * 1024; // 3MB (limite de corpo da requisição na Vercel)

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método não permitido' });
    return;
  }
  if (!isAuthenticated(req)) {
    res.status(401).json({ error: 'Não autenticado' });
    return;
  }

  const { filename, contentType, dataBase64 } = readJsonBody(req);
  if (!filename || !dataBase64) {
    res.status(400).json({ error: 'Arquivo inválido' });
    return;
  }

  let buffer;
  try {
    buffer = Buffer.from(dataBase64, 'base64');
  } catch {
    res.status(400).json({ error: 'Arquivo inválido' });
    return;
  }

  if (buffer.length > MAX_BYTES) {
    res.status(400).json({ error: 'Imagem muito grande (máximo 3MB)' });
    return;
  }

  const safeName = String(filename).replace(/[^a-zA-Z0-9.\-_]/g, '_');
  const pathname = `menu-images/${Date.now()}-${safeName}`;

  try {
    const blob = await put(pathname, buffer, {
      access: 'public',
      contentType: contentType || 'application/octet-stream',
    });
    res.status(200).json({ url: blob.url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao enviar imagem' });
  }
};
