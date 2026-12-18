export const startupPublicationPath = "/startups/#publication";

export const startupPublication = {
  listing: {
    id: "startup-listing",
    title: "Карточка в базе",
    price: "4 000 ₽",
    description: "Подготовлю и опубликую страницу проекта с описанием продукта, его возможностей и ссылкой на сайт.",
  },
  article: {
    id: "startup-article",
    title: "Статья или сравнение",
    price: "2 000 ₽",
    description: "Напишу один текст на выбор: обзор продукта или сравнение с аналогами по функциям, тарифам и сценариям.",
  },
  bundle: {
    id: "startup-publication-bundle",
    title: "Карточка и текст",
    price: "5 000 ₽",
    description: "Опубликую карточку в базе и напишу одну статью или сравнение на выбор.",
  },
} as const;
