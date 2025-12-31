const TelegramBot = require("node-telegram-bot-api");

const bot = new TelegramBot(process.env.TG_TOKEN, {
  polling: false
});

async function postarTelegram(produto) {
  const loja = String(produto.loja || "Oferta").toUpperCase();

  const mensagem = `🔥 *OFERTA ${loja}* 🔥

🛒 *${produto.produto}*
💸 De: R$ ${produto.preco_antigo}
🔥 Por: R$ ${produto.preco_atual}
📉 *-${produto.desconto}% OFF*

👉 [COMPRAR AGORA](${produto.link})
`;

  await bot.sendPhoto(
    process.env.TG_CANAL,
    produto.imagem,
    {
      caption: mensagem,
      parse_mode: "Markdown"
    }
  );
}


module.exports = postarTelegram;
