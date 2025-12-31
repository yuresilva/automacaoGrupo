const axios = require("axios");

const DESCONTO_MINIMO = 20;

async function buscarShopee(keyword = "promoção") {
  // const url = "https://shopee.com.br/api/v4/search/search_items";

  // const { data } = await axios.get(url, {
  //   params: {
  //     by: "relevancy",
  //     keyword,
  //     limit: 30,
  //     newest: 0,
  //     order: "desc",
  //     page_type: "search"
  //   },
  //   headers: {
  //     "User-Agent": "Mozilla/5.0"
  //   }
  // });

  // return data.items
  //   .map(i => {
  //     const p = i.item_basic;

  //     if (!p.price_before_discount) return null;

  //     const precoAntigo = p.price_before_discount / 100000;
  //     const precoAtual = p.price / 100000;

  //     const desconto =
  //       100 - Math.round((precoAtual * 100) / precoAntigo);

  //     if (desconto < DESCONTO_MINIMO) return null;

  //     return {
  //       loja: "Shopee",
  //       produto: p.name,
  //       preco_antigo: precoAntigo.toFixed(2),
  //       preco_atual: precoAtual.toFixed(2),
  //       desconto,
  //       imagem: `https://cf.shopee.com.br/file/${p.image}`,
  //       link: `https://shopee.com.br/product/${p.shopid}/${p.itemid}`
  //     };
  //   })
  //   .filter(Boolean);
    return [
    {
      loja: "Shopee",
      produto: "Produto Teste",
      preco_antigo: "199.99",
      preco_atual: "99.99",
      desconto: 50,
      imagem: "https://www.imgonline.com.ua/examples/rainbow-background-1-big.jpg",
      link: "https://shopee.com.br/product/12345/67890"
    }
  ];
}

module.exports = buscarShopee;
