const express = require('express');
const path = require('path');
const fs = require('fs/promises');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'players.json');

app.use(express.json({ limit: '100kb' }));
app.use(express.static(__dirname, { extensions: ['html'] }));

async function readDatabase() {
  try {
    const content = await fs.readFile(DATA_FILE, 'utf8');
    const data = JSON.parse(content);
    if (data && data.players && typeof data.players === 'object') return data;
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Erro ao ler banco:', error);
  }
  return { players: {}, current: null };
}

app.get('/api/data', async (req, res) => {
  res.json(await readDatabase());
});

app.post('/api/data', async (req, res) => {
  const data = req.body;
  if (!data || typeof data.players !== 'object' || Array.isArray(data.players)) {
    return res.status(400).json({ error: 'Formato de dados inválido.' });
  }

  // Validação básica dos registros antes de persistir no servidor.
  for (const [phone, player] of Object.entries(data.players)) {
    if (!/^\d{10,11}$/.test(phone) || !player || typeof player.nickname !== 'string') {
      return res.status(400).json({ error: 'Cadastro de jogador inválido.' });
    }
  }

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempFile = `${DATA_FILE}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify({ players: data.players, current: data.current || null }, null, 2));
    await fs.rename(tempFile, DATA_FILE);
    res.json({ ok: true });
  } catch (error) {
    console.error('Erro ao salvar banco:', error);
    res.status(500).json({ error: 'Não foi possível salvar os dados.' });
  }
});

app.listen(PORT, () => {
  console.log(`CHRISTMAS RUN disponível em http://localhost:${PORT}`);
});
