const { put } = require('@vercel/blob');
const { isAuthenticated, readJsonBody } = require('../lib/auth');
const seed = require('../data/menu-seed.json');

const MENU_PATHNAME = 'data/menu.json';
const VALID_CATEGORIES = ['artesanais', 'tradicionais', 'combos', 'bebidas', 'adicionais'];

// Usamos a URL direta e determinística do blob (host fixo da store + pathname fixo),
// em vez de list(), que é um índice com consistência eventual e pode não refletir
// uma escrita que acabou de acontecer (causava leitura "voltando" para o seed).
function menuUrl() {
  const host = process.env.BLOB_STORE_HOST;
  if (!host) {
    throw new Error('BLOB_STORE_HOST não configurado');
  }
  return `https://${host}/${MENU_PATHNAME}`;
}

async function writeMenu(items) {
  await put(MENU_PATHNAME, JSON.stringify(items, null, 2), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 0,
  });
  return items;
}

async function readMenu() {
  // Cache-busting: evita servir uma resposta de CDN em cache logo após uma escrita.
  const response = await fetch(`${menuUrl()}?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) {
    return writeMenu(seed);
  }
  return response.json();
}

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    try {
      const items = await readMenu();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(items);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao carregar o cardápio' });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!isAuthenticated(req)) {
      res.status(401).json({ error: 'Não autenticado' });
      return;
    }

    const { id, name, description, price, image, category } = readJsonBody(req);

    if (!name || !String(name).trim()) {
      res.status(400).json({ error: 'Nome é obrigatório' });
      return;
    }
    if (!VALID_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Categoria inválida' });
      return;
    }
    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      res.status(400).json({ error: 'Preço inválido' });
      return;
    }

    try {
      const items = await readMenu();

      if (id !== undefined && id !== null && id !== '') {
        const index = items.findIndex((item) => item.id === Number(id));
        if (index === -1) {
          res.status(404).json({ error: 'Item não encontrado' });
          return;
        }
        items[index] = {
          ...items[index],
          name: String(name).trim(),
          description: description !== undefined ? description : items[index].description || '',
          price: numericPrice,
          category,
          image: image || items[index].image,
        };
      } else {
        if (!image) {
          res.status(400).json({ error: 'Foto é obrigatória para um novo item' });
          return;
        }
        const nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
        items.push({
          id: nextId,
          name: String(name).trim(),
          description: description || '',
          price: numericPrice,
          image,
          category,
        });
      }

      await writeMenu(items);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao salvar o cardápio' });
    }
    return;
  }

  if (req.method === 'DELETE') {
    if (!isAuthenticated(req)) {
      res.status(401).json({ error: 'Não autenticado' });
      return;
    }

    const { id } = readJsonBody(req);
    if (id === undefined || id === null || id === '') {
      res.status(400).json({ error: 'id é obrigatório' });
      return;
    }

    try {
      const items = await readMenu();
      const filtered = items.filter((item) => item.id !== Number(id));
      await writeMenu(filtered);
      res.status(200).json({ ok: true, items: filtered });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao remover item' });
    }
    return;
  }

  res.status(405).json({ error: 'Método não permitido' });
};
