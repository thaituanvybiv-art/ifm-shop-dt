export interface NewsArticle {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  sourceName?: string | null;
  sourceUrl?: string | null;
  publishedAt: string;
  readMinutes: number;
  viewCount?: number;
  image: string;
  featured?: boolean;
  content: string[];
}

export interface NewsQuery {
  q?: string;
  category?: string;
}

export interface NewsListResult {
  articles: NewsArticle[];
  categories: string[];
  featured: NewsArticle | null;
}

export interface NewsDetailResult {
  article: NewsArticle;
  related: NewsArticle[];
}
