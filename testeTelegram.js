require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");

const bot = new TelegramBot(process.env.TG_TOKEN);

bot.sendMessage(
  process.env.TG_CANAL,
  "🚀 Bot conectado com sucesso!"
).then(() => {
  console.log("Mensagem enviada");
}).catch((error) => {
  console.error("Erro ao enviar mensagem:", error.response.body);
});


bot.sendPhoto(
  process.env.TG_CANAL,
  "https://www.imgonline.com.ua/examples/rainbow-background-1-big.jpg",
  { caption: "🛒 Produto Teste\n🔥 Promoção ativa!" }
).then(() => {
  console.log("Foto enviada com sucesso");
}).catch((error) => {
  console.error("Erro ao enviar foto:", error.response.body);
});

const chatId = process.env.TG_CANAL; // Certifique-se de que o chatId está definido corretamente

bot.sendMessage(chatId, "Teste de mensagem simples.");
