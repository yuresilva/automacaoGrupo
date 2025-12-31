#!/usr/bin/env node
require("dotenv").config();

const {
  getAuthPath,
  loadTokens,
  saveTokens,
  exchangeCodeForToken,
  refreshAccessToken
} = require("./src/providers/mercadolivreAuth");

function getArgValue(name) {
  const idx = process.argv.indexOf(name);
  if (idx !== -1) return process.argv[idx + 1];
  const pref = `${name}=`;
  const hit = process.argv.find((a) => a.startsWith(pref));
  if (hit) return hit.slice(pref.length);
  return null;
}

function usage() {
  console.log(`Uso:
  node mlAuth.js --code <CODE>
  node mlAuth.js --refresh

Requer no .env:
  ID_DO_APLICATIVO_ML
  CHAVE_SECRETA_ML
  ML_REDIRECT_URI

Tokens salvos em:
  ${getAuthPath()}
`);
}

(async () => {
  const code = getArgValue("--code") || process.env.ML_CODE;
  const refresh = process.argv.includes("--refresh");

  if (!code && !refresh) {
    usage();
    process.exit(1);
  }

  if (code) {
    const tokens = await exchangeCodeForToken(code);
    // manter refresh_token se já existia e o provider não retornou
    const prev = loadTokens();
    const merged = {
      ...prev,
      ...tokens,
      refresh_token: tokens.refresh_token || prev?.refresh_token
    };
    saveTokens(merged);
    console.log("✅ Tokens salvos:");
    console.log(
      JSON.stringify(
        {
          token_type: merged.token_type,
          expires_in: merged.expires_in,
          user_id: merged.user_id,
          scope: merged.scope,
          auth_file: getAuthPath()
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  const current = loadTokens();
  if (!current?.refresh_token) {
    console.log("❌ Nenhum refresh_token salvo. Rode com --code primeiro.");
    process.exit(1);
  }

  const refreshed = await refreshAccessToken(current.refresh_token);
  const merged = {
    ...current,
    ...refreshed,
    refresh_token: refreshed.refresh_token || current.refresh_token
  };
  saveTokens(merged);
  console.log("✅ Access token renovado e salvo.");
  process.exit(0);
})().catch((e) => {
  console.error("❌ Erro na autenticação ML:", e?.response?.data || e?.message || e);
  process.exit(1);
});
