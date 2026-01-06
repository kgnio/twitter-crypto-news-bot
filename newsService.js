const axios = require("axios");

async function fetchCryptoNews(limit = 5) {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) throw new Error("NEWS_API_KEY is missing.");

  const url = "https://newsapi.org/v2/everything";

  const { data } = await axios.get(url, {
    params: {
      q: "crypto OR cryptocurrency OR bitcoin OR ethereum",
      language: "en",
      sortBy: "publishedAt",
      pageSize: limit,
      apiKey,
    },
  });

  return Array.isArray(data?.articles) ? data.articles : [];
}

module.exports = { fetchCryptoNews };
