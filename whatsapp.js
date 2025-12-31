const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys");

const P = require("pino");
const path = require("path");
const qrcode = require("qrcode-terminal");

const AUTH_DIR = path.join(__dirname, "auth_info");

let sock;
let conectado = false;
let inicializando = false;

let readyResolve;
let readyReject;
let readyPromise;

function resetReadyPromise() {
  readyPromise = new Promise((resolve, reject) => {
    readyResolve = resolve;
    readyReject = reject;
  });
}

resetReadyPromise();

async function iniciarWhatsApp() {
  if (conectado && sock?.user) return;
  if (inicializando) return;
  inicializando = true;

  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

  sock = makeWASocket({
    auth: state,
    logger: P({ level: "silent" }),
    printQRInTerminal: false
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log("📱 QR Code gerado (Baileys). Escaneie com o WhatsApp:");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "close") {
      conectado = false;
      inicializando = false;

      // troca o promise para que chamadas futuras de wait não fiquem presas no anterior
      resetReadyPromise();

      const shouldReconnect =
        lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;

      if (!shouldReconnect) {
        readyReject?.(new Error("WhatsApp desconectado (logged out)"));
        return;
      }

      setTimeout(() => {
        iniciarWhatsApp().catch((e) => {
          console.error("❌ Erro ao reconectar WhatsApp:", e?.message || e);
        });
      }, 1500);
    }

    if (connection === "open") {
      if (!conectado) {
        console.log("✅ WhatsApp conectado");
      }
      conectado = true;
      inicializando = false;
      readyResolve?.(true);
    }
  });

  inicializando = false;
}

function estaConectado() {
  return Boolean(conectado && sock && sock.user);
}

async function waitUntilReady({ timeoutMs = 60000 } = {}) {
  if (estaConectado()) return true;

  if (!sock) {
    await iniciarWhatsApp();
  }

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error("Timeout aguardando WhatsApp")), timeoutMs);
  });

  await Promise.race([readyPromise, timeoutPromise]);
  return true;
}

async function listarGrupos() {
  await waitUntilReady({ timeoutMs: 120000 });

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error("Timeout ao buscar grupos")), 20000);
  });

  const gruposMap = await Promise.race([
    sock.groupFetchAllParticipating(),
    timeoutPromise
  ]);
  const grupos = Object.values(gruposMap).map((g) => ({
    nome: g.subject,
    id: g.id
  }));

  grupos.sort((a, b) => a.nome.localeCompare(b.nome));
  return grupos;
}

function encerrarWhatsApp() {
  try {
    sock?.end?.();
  } finally {
    sock = undefined;
    conectado = false;
    resetReadyPromise();
  }
}

async function enviarWhatsApp(grupoId, imagem, texto) {
  try {
    await waitUntilReady({ timeoutMs: 120000 });
  } catch (e) {
    console.log("⚠️ WhatsApp não está pronto para enviar:", e?.message || e);
    return;
  }

  try {
    await sock.sendMessage(grupoId, {
      image: { url: imagem },
      caption: texto
    });
    console.log("✅ Mensagem enviada para o WhatsApp");
  } catch (error) {
    console.error("❌ Erro ao enviar mensagem pelo WhatsApp:", error.message);
  }
}

module.exports = {
  iniciarWhatsApp,
  enviarWhatsApp,
  estaConectado,
  waitUntilReady,
  listarGrupos,
  encerrarWhatsApp
};
