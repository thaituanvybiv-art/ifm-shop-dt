import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Col, Container, Row, Spinner } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { getNewsDetail } from "../../services/newsService";
import type { NewsArticle } from "../../types/news";
import "./NewsPages.css";

function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function NewsDetailPage() {
  const { slug } = useParams();
  const [article, setArticle] = useState<NewsArticle | null>(null);
  const [related, setRelated] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadArticle() {
      if (!slug) {
        setArticle(null);
        setError("Đường dẫn bài viết không hợp lệ.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setArticle(null);
      setRelated([]);

      try {
        const data = await getNewsDetail(slug);
        if (cancelled) return;
        setArticle(data.article);
        setRelated(data.related);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không thể tải bài viết.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadArticle();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <MainLayout>
      <main className="ifm-news-page py-4 py-lg-5">
        <Container>
          <div className="ifm-article-shell">
            <nav aria-label="breadcrumb" className="mb-4">
              <ol className="breadcrumb small mb-0">
                <li className="breadcrumb-item">
                  <Link to="/" className="text-decoration-none">
                    Trang chủ
                  </Link>
                </li>
                <li className="breadcrumb-item">
                  <Link to="/news" className="text-decoration-none">
                    Tin tức
                  </Link>
                </li>
                <li className="breadcrumb-item active text-truncate" style={{ maxWidth: 260 }} aria-current="page">
                  {article?.title || "Chi tiết bài viết"}
                </li>
              </ol>
            </nav>

            {loading ? (
              <div className="text-center py-5">
                <Spinner animation="border" variant="primary" />
                <p className="text-body-secondary mt-3 mb-0">Đang tải nội dung bài viết...</p>
              </div>
            ) : error || !article ? (
              <div className="text-center py-5 px-3 rounded-4 border bg-body-tertiary">
                <i className="bi bi-file-earmark-x fs-1 text-body-secondary d-block mb-2" aria-hidden="true" />
                <h1 className="h4 fw-bold mb-2">Không tìm thấy bài viết</h1>
                <p className="text-body-secondary mb-4">{error || "Bài viết không tồn tại hoặc đã được gỡ bỏ."}</p>
                <Link to="/news" className="btn btn-primary rounded-pill px-4">
                  <i className="bi bi-arrow-left me-2" aria-hidden="true" />
                  Quay lại tin tức
                </Link>
              </div>
            ) : (
              <>
                <article>
                  <div className="mb-3">
                    <span className="ifm-news-cat-badge">{article.category}</span>
                  </div>

                  <h1 className="ifm-article-title mb-3">{article.title}</h1>
                  <p className="ifm-article-lead mb-4">{article.excerpt}</p>

                  <div className="ifm-news-meta mb-4">
                    <span>
                      <i className="bi bi-person-circle me-1" aria-hidden="true" />
                      {article.author}
                    </span>
                    <span>·</span>
                    <span>
                      <i className="bi bi-calendar3 me-1" aria-hidden="true" />
                      {formatDate(article.publishedAt)}
                    </span>
                    <span>·</span>
                    <span>
                      <i className="bi bi-clock me-1" aria-hidden="true" />
                      {article.readMinutes} phút đọc
                    </span>
                    {typeof article.viewCount === "number" && (
                      <>
                        <span>·</span>
                        <span>
                          <i className="bi bi-eye me-1" aria-hidden="true" />
                          {article.viewCount.toLocaleString("vi-VN")} lượt xem
                        </span>
                      </>
                    )}
                  </div>

                  <img src={article.image} alt={article.title} className="ifm-article-hero-img mb-4" />

                  <div className="ifm-article-prose">
                    {article.content.map((paragraph, idx) => (
                      <p key={`${article.id}-${idx}`}>{paragraph}</p>
                    ))}
                  </div>

                  {article.sourceName && (
                    <div className="ifm-article-source-box my-4">
                      <div className="small text-body-secondary">
                        <i className="bi bi-globe2 me-2 text-primary" aria-hidden="true" />
                        Nguồn tham khảo: <strong className="text-body-emphasis">{article.sourceName}</strong>
                      </div>
                      {article.sourceUrl && (
                        <a
                          href={article.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline-primary btn-sm rounded-pill px-3"
                        >
                          Xem chuyên trang nguồn
                          <i className="bi bi-box-arrow-up-right ms-1" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 pt-3 border-top">
                    <Link to="/news" className="btn btn-outline-secondary rounded-pill px-4">
                      <i className="bi bi-arrow-left me-2" aria-hidden="true" />
                      Tất cả tin tức
                    </Link>
                    <Link to="/products" className="btn btn-primary rounded-pill px-4">
                      Khám phá điện thoại tại IFM Shop
                      <i className="bi bi-arrow-right ms-2" aria-hidden="true" />
                    </Link>
                  </div>
                </article>

                {related.length > 0 && (
                  <section className="mt-5 pt-4 border-top">
                    <div className="d-flex align-items-center justify-content-between mb-4">
                      <h2 className="h4 fw-bold mb-0">Bài viết liên quan</h2>
                      <Link to="/news" className="small text-decoration-none fw-semibold">
                        Xem thêm <i className="bi bi-chevron-right" aria-hidden="true" />
                      </Link>
                    </div>
                    <Row xs={1} md={3} className="g-4">
                      {related.map((item) => (
                        <Col key={item.id}>
                          <Link to={`/news/${item.slug}`} className="ifm-news-card">
                            <div className="ifm-news-card-media">
                              <img src={item.image} alt={item.title} loading="lazy" />
                            </div>
                            <div className="ifm-news-card-body">
                              <span className="ifm-news-cat-badge">{item.category}</span>
                              <h3 className="ifm-news-card-title">{item.title}</h3>
                              <div className="ifm-news-meta mt-auto">{formatDate(item.publishedAt)}</div>
                            </div>
                          </Link>
                        </Col>
                      ))}
                    </Row>
                  </section>
                )}
              </>
            )}
          </div>
        </Container>
      </main>
    </MainLayout>
  );
}
