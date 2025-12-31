const { iniciarWhatsApp, listarGrupos, encerrarWhatsApp } = require("./whatsapp");

(async () => {
  await iniciarWhatsApp();

  const grupos = await listarGrupos();

  console.log(`📋 Listagem de Grupos (${grupos.length} encontrados):`);
  grupos.forEach((g, index) => {
    console.log(`${index + 1}. Nome: ${g.nome}, ID: ${g.id}`);
  });

  encerrarWhatsApp();
  process.exit(0);
})().catch((error) => {
  console.error("Erro ao listar grupos:", error?.message || error);
  try {
    encerrarWhatsApp();
  } catch {}
  process.exit(1);
});