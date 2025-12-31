function applyAffiliateQuery(url, queryString) {
  if (!queryString) return url;

  const normalized = queryString.trim().replace(/^\?/, "");
  if (!normalized) return url;

  const base = new URL(url);
  const extra = new URLSearchParams(normalized);

  for (const [k, v] of extra.entries()) {
    // não sobrescreve parâmetros já existentes por padrão
    if (!base.searchParams.has(k)) {
      base.searchParams.set(k, v);
    }
  }

  return base.toString();
}

function applyAffiliateTemplate(url, template) {
  if (!template) return url;
  const t = template.trim();
  if (!t) return url;

  // {url} = url original (url-encoded)
  // {url_raw} = url original sem encode
  return t
    .replaceAll("{url}", encodeURIComponent(url))
    .replaceAll("{url_raw}", url);
}

function applyAffiliate(url, { template, query } = {}) {
  // template tem prioridade (permite redirect/tracking externo)
  const templated = applyAffiliateTemplate(url, template);
  if (templated !== url) return templated;
  return applyAffiliateQuery(url, query);
}

module.exports = {
  applyAffiliate,
  applyAffiliateQuery,
  applyAffiliateTemplate
};
