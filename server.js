/**
 * MONITOR DE PALCO — Servidor Relay
 * Roda no seu servidor na nuvem
 *
 * Instalar: npm install
 * Rodar:    node server.js  (ou pm2 start server.js --name monitor-palco)
 */

const http = require('http');
const fs   = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT       = process.env.PORT || 3005;
const STATE_FILE = path.join(__dirname, 'state.json');

// ─── ESTADO PERSISTIDO ────────────────────────────────────────────────────────
function carregarEstado() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('[STATE] Erro ao carregar estado:', e.message);
  }
  return {};
}

function salvarEstado(state) {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    console.warn('[STATE] Erro ao salvar estado:', e.message);
  }
}

let estado = carregarEstado();
console.log(`[STATE] Estado carregado com ${Object.keys(estado).length} chaves`);

// ─── Servidor HTTP ─────────────────────────────────────────────────────────────
const httpServer = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    const filePath = path.join(__dirname, 'index.html');
    fs.readFile(filePath, (err, data) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
    return;
  }

  if (req.method === 'GET' && req.url === '/state') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(estado));
    return;
  }

  if (req.method === 'POST' && req.url === '/state') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const update = JSON.parse(body);
        estado = { ...estado, ...update };
        salvarEstado(estado);
        broadcast(celulares, JSON.stringify({ type: 'state', data: update }));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        console.log('[STATE] Atualizado:', update);
      } catch (e) {
        res.writeHead(400);
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

// ─── Servidor WebSocket ────────────────────────────────────────────────────────
const wss = new WebSocketServer({ server: httpServer });

let agente = null;
const celulares = new Set();

wss.on('connection', (ws, req) => {
  console.log(`[WS] Nova conexão de ${req.socket.remoteAddress}`);

  // Envia estado atual ao celular que conectou
  ws.send(JSON.stringify({ type: 'state', data: estado }));

  ws.on('message', (raw) => {
    const msg = raw.toString().trim();

    if (msg === 'AGENTE_CONECTADO') {
      agente = ws;
      console.log('[WS] ✅ Agente local conectado');
      broadcast(celulares, JSON.stringify({ type: 'status', agente: true }));
      return;
    }

    if (ws !== agente) {
      celulares.add(ws);

      try {
        const parsed = JSON.parse(msg);

        if (parsed.type === 'state') {
          estado = { ...estado, ...parsed.data };
          salvarEstado(estado);
          celulares.forEach(c => {
            if (c !== ws && c.readyState === 1) {
              c.send(JSON.stringify({ type: 'state', data: parsed.data }));
            }
          });
          console.log('[STATE] Salvo via WS:', parsed.data);
        }

        if (parsed.type === 'cmd') {
          if (agente && agente.readyState === 1) {
            agente.send(parsed.cmd);
            console.log(`[WS] → Agente: ${parsed.cmd}`);
          }
        }
      } catch {
        if (msg.startsWith('Nctrl') && agente && agente.readyState === 1) {
          agente.send(msg);
        }
      }
    }

    if (ws === agente) {
      broadcast(celulares, msg);
    }
  });

  ws.on('close', () => {
    if (ws === agente) {
      agente = null;
      console.log('[WS] ❌ Agente desconectado');
      broadcast(celulares, JSON.stringify({ type: 'status', agente: false }));
    } else {
      celulares.delete(ws);
    }
  });

  ws.on('error', (err) => console.error('[WS] Erro:', err.message));
});

function broadcast(clients, msg) {
  clients.forEach(c => {
    if (c.readyState === 1) c.send(msg);
  });
}

httpServer.listen(PORT, () => {
  console.log(`\n🎛️  Monitor de Palco — Servidor rodando na porta ${PORT}`);
  console.log(`   http://localhost:${PORT}\n`);
});