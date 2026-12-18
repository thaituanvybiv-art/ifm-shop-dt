import api, { type ApiResponse } from "./api";
import type { NewsDetailResult, NewsListResult, NewsQuery } from "../types/news";

export async function getNewsFeed(query: NewsQuery = {}): Promise<NewsListResult> {
  const params: Record<string, string> = {};
  if (query.q?.trim()) params.q = query.q.trim();
  if (query.category?.trim()) params.category = query.category.trim();

  const response = await api.get<ApiResponse<NewsListResult>>("/news", { params });
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Không thể tải danh sách tin tức.");
  }
  return response.data.data;
}

export async function getNewsDetail(slug: string): Promise<NewsDetailResult> {
  const response = await api.get<ApiResponse<NewsDetailResult>>(`/news/${encodeURIComponent(slug)}`);
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Không tìm thấy bài viết.");
  }
  return response.data.data;
}
