const fs = require("fs");
const path = require("path");
const axios = require("axios");

const DEFAULT_AUTH_PATH = path.join(__dirname, "..", "..", "ml_auth.json");

function getAuthPath() {
  return process.env.ML_AUTH_PATH || DEFAULT_AUTH_PATH;
}

function readJsonIfExists(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });

  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, filePath);
}

function nowMs() {
  return Date.now();
}

function isExpired(tokens) {
  if (!tokens?.access_token || !tokens?.expires_in || !tokens?.obtained_at) return true;
  const expiresAt = Number(tokens.obtained_at) + Number(tokens.expires_in) * 1000;
  // margem de 60s
  return nowMs() >= expiresAt - 60_000;
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var: ${name}`);
  return value;
}

async function exchangeCodeForToken(code) {
  const clientId = requireEnv("ID_DO_APLICATIVO_ML");
  const clientSecret = requireEnv("CHAVE_SECRETA_ML");
  const redirectUri = requireEnv("ML_REDIRECT_URI");

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: clientId,
    client_secret: clientSecret,
    code,
    redirect_uri: redirectUri
  });

  const { data } = await axios.post("https://api.mercadolibre.com/oauth/token", body, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded"
    },
    timeout: 20000
  });

  return {
    ...data,
    obtained_at: nowMs()
  };
}

async function refreshAccessToken(refreshToken) {
  const clientId = requireEnv("ID_DO_APLICATIVO_ML");
  const clientSecret = requireEnv("CHAVE_SECRETA_ML");

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken
  });

  const { data } = await axios.post("https://api.mercadolibre.com/oauth/token", body, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded"
    },
    timeout: 20000
  });

  return {
    ...data,
    obtained_at: nowMs()
  };
}

function loadTokens() {
  return readJsonIfExists(getAuthPath());
}

function saveTokens(tokens) {
  writeJsonAtomic(getAuthPath(), tokens);
}

async function getValidAccessToken() {
  const tokens = loadTokens();
  if (!tokens) return null;

  if (!isExpired(tokens)) return tokens.access_token;

  if (!tokens.refresh_token) return null;

  const refreshed = await refreshAccessToken(tokens.refresh_token);
  // manter refresh_token antigo caso o provider não mande um novo
  const merged = {
    ...tokens,
    ...refreshed,
    refresh_token: refreshed.refresh_token || tokens.refresh_token
  };

  saveTokens(merged);
  return merged.access_token;
}

module.exports = {
  getAuthPath,
  loadTokens,
  saveTokens,
  exchangeCodeForToken,
  refreshAccessToken,
  getValidAccessToken
};
