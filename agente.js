/**
 * MONITOR DE PALCO — Agente Local
 * Roda no PC da igreja (conectado à mesma rede da mesa Waldman)
 *
 * Instalar: npm install
 * Rodar:    node agente.js
 *
 * O agente conecta no servidor na nuvem via WebSocket
 * e repassa os comandos para o mixer via TCP (porta 8000)
 */

const net       = require('net');
const WebSocket = require('ws');

// ─── CONFIGURAÇÕES ────────────────────────────────────────────────────────────
const SERVIDOR_WS  = process.env.SERVIDOR || 'ws://SEU-SERVIDOR.com:3000'; // ← trocar pelo seu
const MIXER_IP     = process.env.MIXER_IP  || '192.168.1.114';
const MIXER_PORT   = parseInt(process.env.MIXER_PORT || '8000');
const RECONECTAR_EM = 5000; // ms para tentar reconectar se cair
// ─────────────────────────────────────────────────────────────────────────────

let ws       = null;
let mixer    = null;
let mixerOk  = false;

// ─── CONEXÃO COM O MIXER (TCP) ────────────────────────────────────────────────
function conectarMixer() {
  console.log(`[MIXER] Conectando em ${MIXER_IP}:${MIXER_PORT}...`);

  mixer = net.createConnection({ host: MIXER_IP, port: MIXER_PORT }, () => {
    mixerOk = true;
    console.log('[MIXER] ✅ Conectado ao Waldman MATRIX');
  });

  mixer.on('data', (data) => {
    const resp = data.toString().trim();
    console.log('[MIXER] ←', resp);
    // Repassa resposta do mixer para o servidor (e daí para os celulares)
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'mixer', data: resp }));
    }
  });

  mixer.on('error', (err) => {
    mixerOk = false;
    console.error('[MIXER] ❌ Erro:', err.message);
  });

  mixer.on('close', () => {
    mixerOk = false;
    console.warn('[MIXER] Conexão fechada. Reconectando em 5s...');
    setTimeout(conectarMixer, RECONECTAR_EM);
  });
}

// ─── ENVIAR COMANDO PARA O MIXER ──────────────────────────────────────────────
function enviarParaMixer(cmd) {
  if (!mixerOk || !mixer) {
    console.warn('[MIXER] ⚠️  Não conectado, comando ignorado:', cmd);
    return;
  }
  // Protocolo Nctrl: comando + \n
  mixer.write(cmd + '\n');
  console.log('[MIXER] →', cmd);
}

// ─── CONEXÃO COM O SERVIDOR NA NUVEM (WebSocket) ─────────────────────────────
function conectarServidor() {
  console.log(`[WS] Conectando no servidor: ${SERVIDOR_WS}`);

  ws = new WebSocket(SERVIDOR_WS);

  ws.on('open', () => {
    console.log('[WS] ✅ Conectado ao servidor');
    ws.send('AGENTE_CONECTADO');
  });

  ws.on('message', (raw) => {
    const msg = raw.toString().trim();
    console.log('[WS] ←', msg);

    // Comando Nctrl vindo de um celular
    if (msg.startsWith('Nctrl')) {
      enviarParaMixer(msg);
    }
  });

  ws.on('error', (err) => {
    console.error('[WS] ❌ Erro:', err.message);
  });

  ws.on('close', () => {
    console.warn(`[WS] Desconectado. Reconectando em ${RECONECTAR_EM / 1000}s...`);
    setTimeout(conectarServidor, RECONECTAR_EM);
  });
}

// ─── INICIAR ──────────────────────────────────────────────────────────────────
console.log('\n🎛️  Monitor de Palco — Agente Local');
console.log(`   Mixer:    ${MIXER_IP}:${MIXER_PORT}`);
console.log(`   Servidor: ${SERVIDOR_WS}\n`);

conectarMixer();
conectarServidor();
