require("dotenv").config();

const { GoogleSpreadsheet } = require("google-spreadsheet");
const { JWT } = require("google-auth-library");

const creds = require("./credentials.json");

(async () => {
  const auth = new JWT({
    email: creds.client_email,
    key: creds.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const doc = new GoogleSpreadsheet(process.env.SHEET_ID, auth);
  await doc.loadInfo();

  const sheet = doc.sheetsByIndex[0];
  await sheet.addRow({
    loja: "Teste",
    produto: "Produto Teste",
    preco_antigo: 100,
    preco_atual: 50,
    imagem: "https://example.com/imagem.jpg",
    link: "https://example.com/produto",
    postado: "não",
  });

  console.log("OK! Escreveu na planilha.");
})();
