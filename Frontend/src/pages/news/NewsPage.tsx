import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, Col, Container, Form, InputGroup, Row, Spinner } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { getNewsFeed } from "../../services/newsService";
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

export default function NewsPage() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [featured, setFeatured] = useState<NewsArticle | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadNews() {
      try {
        setLoading(true);
        setError("");
        const data = await getNewsFeed({ q: search, category });
        if (cancelled) return;
        setArticles(data.articles);
        setFeatured(data.featured);
        setCategories(data.categories);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không thể tải tin tức. Vui lòng thử lại.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadNews();
    return () => {
      cancelled = true;
    };
  }, [search, category]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(keyword.trim());
  }

  function handleResetFilters() {
    setKeyword("");
    setSearch("");
    setCategory("");
  }

  const showFeaturedHero = !search && !category && Boolean(featured);
  const gridArticles = showFeaturedHero && featured
    ? articles.filter((item) => item.id !== featured.id)
    : articles;

  return (
    <MainLayout>
      <main className="ifm-news-page">
        {/* Apple Newsroom Editorial Header */}
        <section className="ifm-news-hero">
          <Container>
            <nav aria-label="breadcrumb" className="mb-3">
              <ol className="breadcrumb small mb-0">
                <li className="breadcrumb-item">
                  <Link to="/" className="text-decoration-none">
                    Trang chủ
                  </Link>
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Tin tức công nghệ
                </li>
              </ol>
            </nav>

            <div className="d-flex flex-wrap align-items-end justify-content-between gap-4">
              <div>
                <div className="ifm-news-eyebrow">
                  <i className="bi bi-newspaper" aria-hidden="true" />
                  <span>IFM Newsroom · Smartphone &amp; Tech</span>
                </div>
                <h1 className="ifm-news-title">Tin tức &amp; Đánh giá Smartphone</h1>
                <p className="ifm-news-subtitle">
                  Tổng hợp bài viết mới nhất về iPhone, Samsung Galaxy, Xiaomi, OPPO, vivo, Google Pixel, công nghệ pin và mẹo sử dụng điện thoại hiệu quả.
                </p>
              </div>
              <div className="d-flex align-items-center gap-3">
                <div className="text-end">
                  <div className="fs-3 fw-bold lh-1 text-body-emphasis">{articles.length}</div>
                  <div className="small text-body-secondary mt-1">Bài viết cập nhật</div>
                </div>
              </div>
            </div>
          </Container>
        </section>

        <Container className="py-4 py-lg-5">
          {/* Category Pills & Search */}
          <div className="ifm-news-toolbar">
            <div className="ifm-news-pills" role="tablist" aria-label="Chuyên mục tin tức">
              <button
                type="button"
                className={`ifm-news-pill ${!category ? "is-active" : ""}`}
                onClick={() => setCategory("")}
              >
                Tất cả
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`ifm-news-pill ${category === cat ? "is-active" : ""}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <Form onSubmit={handleSearch} className="ifm-news-search">
              <InputGroup className="ifm-news-search-group">
                <InputGroup.Text>
                  <i className="bi bi-search text-body-secondary" aria-hidden="true" />
                </InputGroup.Text>
                <Form.Control
                  type="search"
                  placeholder="Tìm iPhone, Galaxy AI, pin, camera..."
                  aria-label="Tìm kiếm bài viết"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
                {search && (
                  <Button
                    variant="link"
                    type="button"
                    className="text-body-secondary text-decoration-none px-2"
                    onClick={handleResetFilters}
                    aria-label="Xóa tìm kiếm"
                  >
                    <i className="bi bi-x-lg" aria-hidden="true" />
                  </Button>
                )}
              </InputGroup>
            </Form>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <Spinner animation="border" variant="primary" />
              <p className="text-body-secondary mt-3 mb-0">Đang tải tin tức mới nhất...</p>
            </div>
          ) : error ? (
            <Alert variant="danger" className="rounded-4">
              {error}
            </Alert>
          ) : (
            <>
              {/* Featured Split Story */}
              {showFeaturedHero && featured && (
                <Link to={`/news/${featured.slug}`} className="ifm-news-featured">
                  <div className="ifm-news-featured-media">
                    <img src={featured.image} alt={featured.title} />
                  </div>
                  <div className="ifm-news-featured-body">
                    <div className="d-flex align-items-center gap-2">
                      <span className="ifm-news-cat-badge">{featured.category}</span>
                      <span className="small fw-semibold text-primary">
                        <i className="bi bi-stars me-1" aria-hidden="true" />
                        Nổi bật
                      </span>
                    </div>

                    <h2 className="ifm-news-featured-title">{featured.title}</h2>
                    <p className="ifm-news-featured-excerpt">{featured.excerpt}</p>

                    <div className="ifm-news-meta mb-3">
                      <span>
                        <i className="bi bi-calendar3 me-1" aria-hidden="true" />
                        {formatDate(featured.publishedAt)}
                      </span>
                      <span>·</span>
                      <span>
                        <i className="bi bi-clock me-1" aria-hidden="true" />
                        {featured.readMinutes} phút đọc
                      </span>
                      {typeof featured.viewCount === "number" && (
                        <>
                          <span>·</span>
                          <span>
                            <i className="bi bi-eye me-1" aria-hidden="true" />
                            {featured.viewCount.toLocaleString("vi-VN")} lượt xem
                          </span>
                        </>
                      )}
                    </div>

                    {featured.sourceName && (
                      <div className="ifm-news-source-pill">
                        <i className="bi bi-globe2" aria-hidden="true" />
                        <span>Nguồn: {featured.sourceName}</span>
                      </div>
                    )}
                  </div>
                </Link>
              )}

              {/* Article Grid */}
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="h4 fw-bold mb-0">
                  {search ? `Kết quả cho “${search}”` : category ? `Chuyên mục: ${category}` : "Bài viết mới nhất"}
                </h2>
                {(search || category) && (
                  <Button variant="link" size="sm" className="text-decoration-none" onClick={handleResetFilters}>
                    Xem tất cả
                  </Button>
                )}
              </div>

              {gridArticles.length === 0 ? (
                <div className="text-center py-5 px-3 rounded-4 border bg-body-tertiary">
                  <i className="bi bi-search fs-1 text-body-secondary opacity-50 d-block mb-2" aria-hidden="true" />
                  <h3 className="h5 fw-semibold mb-1">Không tìm thấy bài viết phù hợp</h3>
                  <p className="text-body-secondary small mb-3">
                    Thử nhập từ khóa khác hoặc chuyển về chuyên mục Tất cả.
                  </p>
                  <Button variant="primary" size="sm" className="rounded-pill px-4" onClick={handleResetFilters}>
                    Đặt lại bộ lọc
                  </Button>
                </div>
              ) : (
                <Row xs={1} md={2} lg={3} className="g-4">
                  {gridArticles.map((article) => (
                    <Col key={article.id}>
                      <Link to={`/news/${article.slug}`} className="ifm-news-card">
                        <div className="ifm-news-card-media">
                          <img src={article.image} alt={article.title} loading="lazy" />
                        </div>
                        <div className="ifm-news-card-body">
                          <div className="d-flex align-items-center justify-content-between gap-2">
                            <span className="ifm-news-cat-badge">{article.category}</span>
                            <span className="small text-body-secondary">{article.readMinutes} phút</span>
                          </div>

                          <h3 className="ifm-news-card-title">{article.title}</h3>
                          <p className="ifm-news-card-excerpt">{article.excerpt}</p>

                          <div className="ifm-news-meta mb-2">
                            <span>{formatDate(article.publishedAt)}</span>
                            {typeof article.viewCount === "number" && (
                              <>
                                <span>·</span>
                                <span>{article.viewCount.toLocaleString("vi-VN")} xem</span>
                              </>
                            )}
                          </div>

                          {article.sourceName && (
                            <div className="ifm-news-source-pill">
                              <i className="bi bi-globe2" aria-hidden="true" />
                              <span className="text-truncate">{article.sourceName}</span>
                            </div>
                          )}
                        </div>
                      </Link>
                    </Col>
                  ))}
                </Row>
              )}
            </>
          )}
        </Container>
      </main>
    </MainLayout>
  );
}
