const axios = require("axios");
const cheerio = require("cheerio");
const { applyAffiliate } = require("../utils/affiliate");
const { getValidAccessToken } = require("./mercadolivreAuth");

const DEFAULT_SITE_ID = "MLB";
const DEFAULT_LIMIT = 30;
const DEFAULT_MIN_DISCOUNT = 20;

function normalizeThumbnail(thumbnailUrl) {
  if (!thumbnailUrl) return thumbnailUrl;
  // tenta pegar imagem maior (padrão do ML)
  return thumbnailUrl.replace("-I.", "-O.");
}

function calcDiscountPercent(oldPrice, newPrice) {
  if (!oldPrice || !newPrice) return 0;
  return 100 - Math.round((newPrice * 100) / oldPrice);
}

function parsePrice(priceText) {
  if (!priceText) return null;
  // Remove "R$", pontos de milhar e converte vírgula para ponto
  const cleaned = priceText
    .replace(/R\$\s*/gi, "")
    .replace(/\./g, "")
    .replace(",", ".")
    .trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

/**
 * Busca produtos via web scraping do Mercado Livre
 */
async function buscarMercadoLivreScraping(keyword = "promoção", opts = {}) {
  const limit = Number(opts.limit || process.env.ML_LIMIT || DEFAULT_LIMIT);
  const minDiscount = Number(
    opts.minDiscount || process.env.ML_DESCONTO_MINIMO || DEFAULT_MIN_DISCOUNT
  );

  // Usar URL de ofertas/promoções
  const searchUrl = `https://lista.mercadolivre.com.br/${encodeURIComponent(keyword.replace(/ /g, '-'))}`;

  try {
    const { data: html } = await axios.get(searchUrl, {
      timeout: 20000,
      maxRedirects: 5,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
        Pragma: "no-cache"
      }
    });

    const $ = cheerio.load(html);
    const produtos = [];

    const affiliateTemplate = process.env.ML_AFFILIATE_TEMPLATE;
    const affiliateQuery = process.env.ML_AFFILIATE_QUERY;

    // Seletor atualizado para os cards de produto do ML (poly-card)
    $(".ui-search-layout__item").each((i, el) => {
      if (produtos.length >= limit) return false;

      const $item = $(el);

      // Busca link do produto (href com produto.mercadolivre)
      let link = "";
      $item.find("a[href*='produto.mercadolivre'], a[href*='mercadolivre.com.br']").each((j, a) => {
        const href = $(a).attr("href") || "";
        if (href.includes("produto.mercadolivre") || href.match(/MLB-?\d+/)) {
          link = href;
          return false; // break
        }
      });

      // Título usando seletores poly-
      const titulo = $item.find(".poly-component__title").text().trim() ||
                     $item.find("h2").text().trim() ||
                     $item.find("h3").text().trim();

      // Preços usando seletores poly- e andes-money-amount
      const $priceContainer = $item.find(".poly-component__price, .poly-price__current");
      const precoAtualText = $priceContainer.find(".andes-money-amount__fraction").first().text() ||
                             $item.find(".andes-money-amount__fraction").first().text();
      const centavosText = $priceContainer.find(".andes-money-amount__cents").first().text();
      
      // Preço anterior (riscado)
      const precoAntigoText = $item.find(".andes-money-amount--previous .andes-money-amount__fraction").text() ||
                              $item.find("s .andes-money-amount__fraction").text();
      const centavosAntigoText = $item.find(".andes-money-amount--previous .andes-money-amount__cents").text();
      
      // Desconto (se disponível diretamente)
      const descontoText = $item.find(".andes-money-amount__discount, .poly-component__discount, .ui-search-price__discount").text();

      // Imagem - tentar vários seletores
      const imgSrc = $item.find("img.poly-component__picture").attr("data-src") ||
                     $item.find("img.poly-component__picture").attr("src") ||
                     $item.find(".poly-card__portada img").attr("data-src") ||
                     $item.find(".poly-card__portada img").attr("src") ||
                     $item.find("img[data-src]").attr("data-src") ||
                     $item.find("img").attr("src") || "";

      // Parse preços
      let precoAtual = parsePrice(precoAtualText);
      if (precoAtual && centavosText) {
        precoAtual += parseInt(centavosText, 10) / 100;
      }

      let precoAntigo = parsePrice(precoAntigoText);
      if (precoAntigo && centavosAntigoText) {
        precoAntigo += parseInt(centavosAntigoText, 10) / 100;
      }

      // Calcula desconto
      let desconto = 0;
      if (precoAntigo && precoAtual && precoAntigo > precoAtual) {
        desconto = calcDiscountPercent(precoAntigo, precoAtual);
      } else if (descontoText) {
        // Extrai número do texto de desconto (ex: "20% OFF")
        const match = descontoText.match(/(\d+)%/);
        if (match) desconto = parseInt(match[1], 10);
      }

      // Filtra por desconto mínimo
      if (!titulo || !link || !precoAtual || desconto < minDiscount) return;

      // Limpa URL de parâmetros de tracking, mantendo apenas o ID do produto
      let cleanLink = link.split("#")[0];
      // Decodifica entidades HTML
      cleanLink = cleanLink.replace(/&amp;/g, "&");
      // Remove parâmetros de busca, mas mantém searchVariation se necessário
      const urlObj = new URL(cleanLink);
      const searchVariation = urlObj.searchParams.get("searchVariation");
      cleanLink = `${urlObj.origin}${urlObj.pathname}`;
      if (searchVariation) {
        cleanLink += `?searchVariation=${searchVariation}`;
      }

      const linkAfiliado = applyAffiliate(cleanLink, {
        template: affiliateTemplate,
        query: affiliateQuery
      });

      produtos.push({
        loja: "Mercado Livre",
        produto: titulo,
        preco_antigo: precoAntigo ? precoAntigo.toFixed(2) : precoAtual.toFixed(2),
        preco_atual: precoAtual.toFixed(2),
        desconto,
        imagem: normalizeThumbnail(imgSrc),
        link: linkAfiliado
      });
    });

    console.log(`✅ Mercado Livre: ${produtos.length} produtos encontrados via scraping`);
    return produtos;

  } catch (e) {
    const status = e?.response?.status;
    const msg = e?.message || e;
    console.log(`⚠️ Mercado Livre scraping falhou (status ${status || "?"}): ${msg}`);
    return [];
  }
}

async function buscarMercadoLivre(keyword = "promoção", opts = {}) {
  const siteId = opts.siteId || process.env.ML_SITE_ID || DEFAULT_SITE_ID;
  const limit = Number(opts.limit || process.env.ML_LIMIT || DEFAULT_LIMIT);
  const minDiscount = Number(
    opts.minDiscount || process.env.ML_DESCONTO_MINIMO || DEFAULT_MIN_DISCOUNT
  );

  const url = `https://api.mercadolibre.com/sites/${siteId}/search`;

  let data;
  try {
    const accessToken = await getValidAccessToken().catch(() => null);

    const resp = await axios.get(url, {
      params: {
        q: keyword,
        limit
      },
      timeout: 20000,
      headers: {
        // alguns POPs do CloudFront/WAF bloqueiam UA padrão do axios
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Accept: "application/json,text/plain,*/*",
        "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      }
    });
    data = resp.data;
  } catch (e) {
    const status = e?.response?.status;
    const msg = e?.response?.data?.message || e?.message || e;
    console.log(`⚠️ API Mercado Livre indisponível (status ${status || "?"}): ${msg}`);
    console.log("🔄 Tentando via scraping...");
    
    // Fallback para scraping
    return buscarMercadoLivreScraping(keyword, { limit, minDiscount });
  }

  const affiliateTemplate = process.env.ML_AFFILIATE_TEMPLATE;
  const affiliateQuery = process.env.ML_AFFILIATE_QUERY;

  const produtos = (data?.results || [])
    .filter((p) => p?.original_price && p?.price && p.price < p.original_price)
    .map((p) => {
      const precoAntigo = Number(p.original_price);
      const precoAtual = Number(p.price);
      const desconto = calcDiscountPercent(precoAntigo, precoAtual);

      if (!Number.isFinite(desconto) || desconto < minDiscount) return null;

      const linkAfiliado = applyAffiliate(p.permalink, {
        template: affiliateTemplate,
        query: affiliateQuery
      });

      return {
        loja: "Mercado Livre",
        produto: p.title,
        preco_antigo: precoAntigo.toFixed(2),
        preco_atual: precoAtual.toFixed(2),
        desconto,
        imagem: normalizeThumbnail(p.thumbnail),
        link: linkAfiliado
      };
    })
    .filter(Boolean);

  // Se a API não retornou produtos com desconto, tenta scraping
  if (produtos.length === 0) {
    console.log("🔄 API não retornou produtos com desconto, tentando scraping...");
    return buscarMercadoLivreScraping(keyword, { limit, minDiscount });
  }

  console.log(`✅ Mercado Livre: ${produtos.length} produtos encontrados via API`);
  return produtos;
}

async function fetchUserItems(userId) {
  const url = `https://api.mercadolibre.com/users/${userId}/items/search`;

  try {
    const accessToken = await getValidAccessToken();

    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Accept: "application/json,text/plain,*/*",
        "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7"
      }
    });

    return response.data;
  } catch (error) {
    const status = error?.response?.status;
    const message = error?.response?.data?.message || error?.message || error;
    console.error(`⚠️ Erro ao buscar itens do usuário (status ${status || "?"}): ${message}`);
    return null;
  }
}

module.exports = { buscarMercadoLivre, buscarMercadoLivreScraping, fetchUserItems };
