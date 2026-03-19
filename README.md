# 🎛️ Monitor de Palco — Waldman MATRIX 26

Sistema de controle de monitor de palco para celular.  
Cada músico abre no próprio celular e controla o que ouve no fone.

---

## Arquitetura

```
Celular do músico
      ↕ WebSocket (internet)
Servidor na nuvem  ←→  server.js
      ↕ WebSocket (internet)
PC na igreja  ←→  agente.js
      ↕ TCP porta 8000
Mesa Waldman MATRIX 26 (192.168.1.114)
```

---

## 1. Subir no GitHub

```bash
# Na pasta do projeto
git init
git add .
git commit -m "primeiro commit"

# Crie um repositório no github.com e depois:
git remote add origin https://github.com/SEU-USUARIO/monitor-palco.git
git push -u origin main
```

---

## 2. Deploy no Servidor (via SSH)

```bash
# Acesse seu servidor
ssh usuario@SEU-SERVIDOR.com

# Clone o projeto
git clone https://github.com/SEU-USUARIO/monitor-palco.git
cd monitor-palco

# Instale as dependências
npm install

# Instale o pm2 (se não tiver)
npm install -g pm2

# Suba o servidor
pm2 start server.js --name monitor-palco

# Para salvar e reiniciar automaticamente no boot
pm2 save
pm2 startup
```

### Atualizar depois de mudanças:
```bash
git pull
pm2 restart monitor-palco
```

---

## 3. Configurar o index.html

Abra o `index.html` e altere a linha do servidor WebSocket:

```js
const SERVIDOR_WS = 'ws://SEU-SERVIDOR.com:3000';
```

---

## 4. Rodar o Agente Local (PC da Igreja)

O PC da igreja precisa estar na mesma rede Wi-Fi da mesa.

```bash
# Baixe o projeto no PC da igreja também
git clone https://github.com/SEU-USUARIO/monitor-palco.git
cd monitor-palco
npm install

# Rode o agente
node agente.js
```

### Configurar o agente (se necessário):
Abra o `agente.js` e altere as linhas:

```js
const SERVIDOR_WS = 'ws://SEU-SERVIDOR.com:3000'; // ← seu servidor
const MIXER_IP    = '192.168.1.114';               // ← IP da mesa
const MIXER_PORT  = 8000;                          // ← porta TCP da mesa
```

---

## 5. Usar no culto

1. PC da igreja ligado → `node agente.js` rodando
2. Músico conecta o celular no Wi-Fi da igreja
3. Abre `http://SEU-SERVIDOR.com:3000` no browser
4. Toca no próprio instrumento e ajusta o fone

---

## Canais configurados

| Músico    | BUS saída | Entradas         |
|-----------|-----------|------------------|
| Bateria   | BUS 4     | CH 14            |
| Baixo     | BUS 5     | CH 12            |
| Guitarra  | BUS 6     | CH 8 + 9 (stereo)|
| Teclado 1 | BUS 7     | CH 13            |
| Teclado 2 | BUS 8     | CH 10 + 11 (stereo)|

**Faders do fone** (todos os músicos controlam):
- 🥁 Bateria (CH 14)
- 🎸 Baixo (CH 12)
- 🎸 Guitarra Stereo (CH 8+9)
- 🎹 Teclado 1 (CH 13)
- 🎹 Teclado 2 Stereo (CH 10+11)
- 🪕 Violão (CH 15)
