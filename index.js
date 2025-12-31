require("dotenv").config();
const cron = require("node-cron");

const buscarShopee = require("./shopee");
const buscarMercadoLivre = require("./mercadolivre");
const postarTelegram = require("./telegram");
const { jaPostado, salvar } = require("./sheets");
const { iniciarWhatsApp, enviarWhatsApp, waitUntilReady } = require("./whatsapp");

const LIMITE_POSTS_POR_CICLO = Number(process.env.LIMITE_POSTS_POR_CICLO || 4);
const CRON_EXPR = process.env.CRON_EXPR || "*/20 * * * *";
const POST_DELAY_MS = Number(process.env.POST_DELAY_MS || 10000);

function mensagemWhatsApp(produto) {
  return `🔥 OFERTA ${produto.loja.toUpperCase()} 🔥

🛒 ${produto.produto}
💸 De: R$ ${produto.preco_antigo}
🔥 Por: R$ ${produto.preco_atual}
📉 ${produto.desconto}% OFF

👉 Comprar:
${produto.link}`;
}

async function executar() {
  try {
    await waitUntilReady({ timeoutMs: 120000 });
  } catch (e) {
    console.log("⚠️ WhatsApp não conectou a tempo:", e?.message || e);
    return;
  }

  const resultados = await Promise.allSettled([
    buscarShopee("promoção"),
    buscarMercadoLivre("promoção")
  ]);

  const produtos = resultados.flatMap((r) => {
    if (r.status === "fulfilled") return Array.isArray(r.value) ? r.value : [];
    console.log("⚠️ Erro ao buscar produtos:", r.reason?.message || r.reason);
    return [];
  });

  let postados = 0;

  for (const p of produtos) {
    if (postados >= LIMITE_POSTS_POR_CICLO) break;
    if (await jaPostado(p.link)) continue;

    await postarTelegram(p);

    await enviarWhatsApp(
      process.env.WA_GRUPO_ID,
      p.imagem,
      mensagemWhatsApp(p)
    );

    await salvar(p);

    postados++;
    await new Promise(r => setTimeout(r, POST_DELAY_MS));
  }

  console.log(`✅ ${postados} posts enviados`);
}

// START
iniciarWhatsApp();
cron.schedule(CRON_EXPR, executar);
executar();
