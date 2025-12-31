# shopee-bot

Bot que busca ofertas, publica no Telegram/WhatsApp e registra no Google Sheets.

## Setup

```bash
npm install
cp .env.example .env
```

## WhatsApp (Baileys)

- Rode `node listarGrupos.js` para autenticar e listar grupos.
- O Baileys cria/usa a pasta `auth_info/` automaticamente.

## Mercado Livre (links de afiliado)

O buscador usa o endpoint público de busca do Mercado Livre e transforma o link do produto para um link de afiliado.

Configure **um** dos dois:

- `ML_AFFILIATE_QUERY`: parâmetros para adicionar na URL (não sobrescreve os já existentes)
  - Ex: `matt_tool=123&matt_word=abc`
- `ML_AFFILIATE_TEMPLATE`: template completo para link de tracking
  - Ex: `https://tracker.seusite.com/click?url={url}`

### OAuth (opcional)

Se o endpoint de busca do Mercado Livre retornar `403` (bloqueio/WAF), você pode salvar um `access_token` e o provider vai tentar usar `Authorization: Bearer ...` automaticamente.

1) No `.env`, preencha:
- `ID_DO_APLICATIVO_ML`
- `CHAVE_SECRETA_ML`
- `ML_REDIRECT_URI` (ex: `https://talkefy.com.br/`)

2) Abra a URL de autorização (`URL_BASE_ML`), autorize e copie o `code` da URL de redirect.

3) Troque `code` por tokens e salve localmente:

```bash
node mlAuth.js --code "SEU_CODE_AQUI"
```

Os tokens ficam em `ml_auth.json` (ou no caminho definido em `ML_AUTH_PATH`) e serão renovados via `refresh_token` quando necessário.

## Rodar

```bash
node index.js
```
