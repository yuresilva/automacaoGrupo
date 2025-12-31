const { GoogleSpreadsheet } = require("google-spreadsheet");
const { JWT } = require("google-auth-library");
const creds = require("./credentials.json");

const doc = new GoogleSpreadsheet(process.env.SHEET_ID);

let initPromise;

async function init() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const auth = new JWT({
      email: creds.client_email,
      key: creds.private_key,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    doc.auth = auth;
    await doc.loadInfo();
    return doc;
  })();

  return initPromise;
}

async function getSheet0() {
  await init();
  const sheet = doc.sheetsByIndex[0];
  if (!sheet) {
    throw new Error("Planilha não encontrada (sheetsByIndex[0])");
  }
  return sheet;
}

async function jaPostado(link) {
  const sheet = await getSheet0();
  const rows = await sheet.getRows();
  return rows.some(r => r.link === link);
}

async function salvar(produto) {
  const sheet = await getSheet0();
  await sheet.addRow({ ...produto, postado: "SIM" });
}

module.exports = { jaPostado, salvar };
