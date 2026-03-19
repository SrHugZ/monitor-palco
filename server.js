/**
 * MONITOR DE PALCO — Servidor Relay
 * Roda no seu servidor na nuvem
 * Faz a ponte entre os celulares dos músicos e o agente local da igreja
 *
 * Instalar: npm install
 * Rodar:    node server.js  (ou pm2 start server.js --name monitor-palco)
 */

const http = require('http');
const fs   = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3005;

// ─── Servidor HTTP (serve o index.html) ───────────────────────────────────────
const httpServer = http.createServer((req, res) => {
  const filePath = path.join(__dirname, 'index.html');
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
});

// ─── Servidor WebSocket ────────────────────────────────────────────────────────
const wss = new WebSocketServer({ server: httpServer });

let agente = null;        // conexão do agente local da igreja
const celulares = new Set(); // conexões dos celulares dos músicos

wss.on('connection', (ws, req) => {
  console.log(`[WS] Nova conexão de ${req.socket.remoteAddress}`);

  ws.on('message', (raw) => {
    const msg = raw.toString().trim();

    // Agente local se identifica ao conectar
    if (msg === 'AGENTE_CONECTADO') {
      agente = ws;
      console.log('[WS] ✅ Agente local conectado');
      broadcast(celulares, JSON.stringify({ type: 'status', agente: true }));
      return;
    }

    // Mensagem vinda de um celular → repassa para o agente
    if (ws !== agente) {
      celulares.add(ws);
      if (agente && agente.readyState === 1) {
        agente.send(msg);
        console.log(`[WS] → Agente: ${msg}`);
      } else {
        ws.send(JSON.stringify({ type: 'error', msg: 'Agente local offline' }));
        console.warn('[WS] ⚠️  Agente offline, comando descartado:', msg);
      }
    }

    // Resposta do agente → repassa para todos os celulares
    if (ws === agente) {
      broadcast(celulares, msg);
    }
  });

  ws.on('close', () => {
    if (ws === agente) {
      agente = null;
      console.log('[WS] ❌ Agente local desconectado');
      broadcast(celulares, JSON.stringify({ type: 'status', agente: false }));
    } else {
      celulares.delete(ws);
      console.log('[WS] Celular desconectado');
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
  console.log(`\n🎛️  Monitor de Palco — Servidor rodando`);
  console.log(`   http://localhost:${PORT}`);
  console.log(`   WebSocket: ws://localhost:${PORT}\n`);
});
