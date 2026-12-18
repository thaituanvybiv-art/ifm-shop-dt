import sql from "../config/database";
import { pool } from "../config/database";
import { parseSpecificationsJson, specsObjectToLegacyArray } from "../utils/productSpecs";

export interface ProductFilters {
  q?: string;
  categoryId?: number;
  categorySlug?: string;
  brandId?: number;
  brandSlug?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: "newest" | "price_asc" | "price_desc";
}

/**
 * Truy vấn cơ bản dùng chung cho danh sách và chi tiết sản phẩm.
 * Giá và tồn kho ưu tiên lấy từ ProductVariants.
 */
const PRODUCT_SELECT = `
  SELECT
    p.Id AS id,
    p.CategoryId AS category_id,
    c.Name AS category_name,
    c.Slug AS category_slug,

    p.BrandId AS brand_id,
    b.Name AS brand_name,
    b.Slug AS brand_slug,
    b.LogoUrl AS brand_logo_url,

    p.Name AS name,
    p.Slug AS slug,
    p.Description AS description,
    p.Specifications AS raw_specifications,
    COALESCE(p.WarrantyMonths, 12) AS warranty_months,

    COALESCE(variantSummary.MinPrice, p.Price) AS price,
    CASE WHEN p.IsNew=1 THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS is_new,
    CASE WHEN p.IsFeatured=1 THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS is_featured,
    p.FeaturedSortOrder AS featured_sort_order,
    CASE WHEN p.DiscountPercent IS NOT NULL
              AND p.DiscountStartsAt <= SYSUTCDATETIME()
              AND p.DiscountEndsAt > SYSUTCDATETIME()
         THEN p.DiscountPercent ELSE NULL END AS discount_percent,
    CASE WHEN p.DiscountPercent IS NOT NULL
              AND p.DiscountStartsAt <= SYSUTCDATETIME()
              AND p.DiscountEndsAt > SYSUTCDATETIME()
         THEN CAST(ROUND(COALESCE(variantSummary.MinPrice,p.Price)*(1-p.DiscountPercent/100.0),0) AS decimal(18,2))
         ELSE NULL END AS sale_price,

    CASE
      WHEN variantSummary.VariantCount > 0
        THEN COALESCE(variantSummary.TotalStock, 0)
      ELSE p.StockQuantity
    END AS stock_quantity,

    COALESCE(primaryImage.ImageUrl, p.ImageUrl) AS image_url,

    p.Status AS status,
    p.CreatedAt AS created_at,
    p.UpdatedAt AS updated_at

  FROM dbo.Products AS p

  LEFT JOIN dbo.Categories AS c
    ON c.Id = p.CategoryId

  LEFT JOIN dbo.Brands AS b
    ON b.Id = p.BrandId

  LEFT JOIN (
    SELECT
      pv.ProductId,
      MIN(
        CASE
          WHEN pv.Status IN ('active', 'out_of_stock')
          THEN pv.Price
        END
      ) AS MinPrice,

      SUM(
        CASE
          WHEN pv.Status IN ('active', 'out_of_stock')
          THEN pv.StockQuantity
          ELSE 0
        END
      ) AS TotalStock,

      COUNT(
        CASE
          WHEN pv.Status IN ('active', 'out_of_stock')
          THEN 1
        END
      ) AS VariantCount

    FROM dbo.ProductVariants AS pv
    GROUP BY pv.ProductId
  ) AS variantSummary ON variantSummary.ProductId = p.Id

  LEFT JOIN dbo.ProductImages AS primaryImage
    ON primaryImage.Id = (
      SELECT pi.Id
      FROM dbo.ProductImages AS pi
      WHERE pi.ProductId = p.Id
      ORDER BY pi.IsPrimary DESC, pi.SortOrder ASC, pi.Id ASC
      LIMIT 1
    )
`;

/**
 * Lấy danh sách sản phẩm, tìm kiếm, lọc danh mục/hãng và sắp xếp.
 */
export async function findProducts(
  filters: ProductFilters,
) {
  const request = pool.request();
  const conditions = ["p.Status = 'active'"];

  if (filters.q) {
    conditions.push(`
      (
        p.Name LIKE @search
        OR p.Slug LIKE @search
        OR p.Description LIKE @search
        OR b.Name LIKE @search
      )
    `);

    request.input(
      "search",
      sql.NVarChar(200),
      `%${filters.q.slice(0, 180)}%`,
    );
  }

  if (filters.categoryId !== undefined) {
    conditions.push("p.CategoryId = @categoryId");

    request.input(
      "categoryId",
      sql.Int,
      filters.categoryId,
    );
  }

  // Lọc theo slug danh mục (vd: dien-thoai, laptop, tivi, phu-kien)
  if (filters.categorySlug) {
    conditions.push("c.Slug = @categorySlug");
    request.input("categorySlug", sql.VarChar(160), filters.categorySlug);
  }

  if (filters.brandId !== undefined) {
    conditions.push("p.BrandId = @brandId");

    request.input(
      "brandId",
      sql.Int,
      filters.brandId,
    );
  }

  // Lọc theo slug thương hiệu (vd: apple, samsung, asus, lg)
  if (filters.brandSlug) {
    conditions.push("b.Slug = @brandSlug");
    request.input("brandSlug", sql.VarChar(150), filters.brandSlug);
  }

  // Lọc theo khoảng giá thực tế (ưu tiên giá biến thể thấp nhất)
  if (filters.minPrice !== undefined) {
    conditions.push("COALESCE(variantSummary.MinPrice, p.Price) >= @minPrice");
    request.input("minPrice", sql.Decimal(18, 2), filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    conditions.push("COALESCE(variantSummary.MinPrice, p.Price) <= @maxPrice");
    request.input("maxPrice", sql.Decimal(18, 2), filters.maxPrice);
  }

  // Chỉ cho phép các biểu thức sắp xếp đã định nghĩa.
  const sortOptions: Record<string, string> = {
    newest: "p.CreatedAt DESC, p.Id DESC",
    price_asc: "price ASC, p.Id DESC",
    price_desc: "price DESC, p.Id DESC",
  };

  const orderBy =
    sortOptions[filters.sort ?? "newest"] ??
    sortOptions.newest;

  const result = await request.query(`
    ${PRODUCT_SELECT}

    WHERE ${conditions.join(" AND ")}

    ORDER BY ${orderBy}
  `);

  const products = result.recordset;
  if (!products.length) return products;

  const variantsRequest = pool.request();
  const productIdParameters = products.map((product: Record<string, unknown>, index: number) => {
    const parameter = `productId${index}`;
    variantsRequest.input(parameter, sql.Int, Number(product.id));
    return `@${parameter}`;
  });
  const variantsResult = await variantsRequest.query(`
    SELECT
      Id AS id,
      ProductId AS product_id,
      SKU AS sku,
      VariantName AS variant_name,
      Color AS color,
      RAM AS ram,
      Storage AS storage,
      Size AS size,
      Price AS price,
      StockQuantity AS stock_quantity,
      Status AS status
    FROM dbo.ProductVariants
    WHERE ProductId IN (${productIdParameters.join(",")})
      AND Status IN ('active', 'out_of_stock')
    ORDER BY ProductId ASC, Id ASC
  `);

  const variantsByProduct = new Map<number, Array<Record<string, unknown>>>();
  for (const variant of variantsResult.recordset as Array<Record<string, unknown>>) {
    const productId = Number(variant.product_id);
    const variants = variantsByProduct.get(productId) ?? [];
    variants.push(variant);
    variantsByProduct.set(productId, variants);
  }

  const imagesRequest = pool.request();
  const imageProductParameters = products.map((product: Record<string, unknown>, index: number) => {
    const parameter = `imageProductId${index}`;
    imagesRequest.input(parameter, sql.Int, Number(product.id));
    return `@${parameter}`;
  });
  const imagesResult = await imagesRequest.query(`
    SELECT
      Id AS id,
      ProductId AS product_id,
      ImageUrl AS url,
      AltText AS alt_text,
      IsPrimary AS is_primary,
      SortOrder AS sort_order
    FROM dbo.ProductImages
    WHERE ProductId IN (${imageProductParameters.join(",")})
    ORDER BY ProductId ASC, IsPrimary DESC, SortOrder ASC, Id ASC
  `);

  const imagesByProduct = new Map<number, Array<Record<string, unknown>>>();
  for (const image of imagesResult.recordset as Array<Record<string, unknown>>) {
    const productId = Number(image.product_id);
    const images = imagesByProduct.get(productId) ?? [];
    images.push(image);
    imagesByProduct.set(productId, images);
  }

  return products.map((product: Record<string, unknown>) => {
    const { raw_specifications, ...rest } = product;
    return {
      ...rest,
      warranty_months: Number(rest.warranty_months ?? 12),
      specs: parseSpecificationsJson(raw_specifications),
      variants: variantsByProduct.get(Number(product.id)) ?? [],
      images: imagesByProduct.get(Number(product.id)) ?? [],
    };
  });
}

/**
 * Lấy chi tiết theo slug hoặc ID sản phẩm.
 * Đọc thêm hình ảnh, phiên bản và thông số kỹ thuật.
 */
export async function findProductByIdentifier(
  identifier: string,
) {
  const request = pool.request().input(
    "identifier",
    sql.NVarChar(200),
    identifier,
  );

  let identifierCondition = "p.Slug = @identifier";

  if (/^\d+$/.test(identifier)) {
    const id = Number(identifier);

    if (
      Number.isSafeInteger(id) &&
      id > 0 &&
      id <= 2147483647
    ) {
      request.input("productId", sql.Int, id);

      identifierCondition =
        "(p.Slug = @identifier OR p.Id = @productId)";
    }
  }

  const result = await request.query(`
    ${PRODUCT_SELECT}

    WHERE p.Status = 'active'
      AND ${identifierCondition}
  `);

  const product = result.recordset[0];

  if (!product) {
    return null;
  }

  const productId = Number(product.id);

  // Đọc các bảng liên quan song song.
  const [imagesResult, variantsResult, specsResult] =
    await Promise.all([
      pool.request()
        .input("productId", sql.Int, productId)
        .query(`
          SELECT
            Id AS id,
            ImageUrl AS url,
            AltText AS alt_text,
            IsPrimary AS is_primary,
            SortOrder AS sort_order
          FROM dbo.ProductImages
          WHERE ProductId = @productId
          ORDER BY
            CASE WHEN IsPrimary = 1 THEN 0 ELSE 1 END,
            SortOrder ASC,
            Id ASC
        `),

      pool.request()
        .input("productId", sql.Int, productId)
        .query(`
          SELECT
            Id AS id,
            SKU AS sku,
            VariantName AS variant_name,
            Color AS color,
            RAM AS ram,
            Storage AS storage,
            Size AS size,
            Price AS price,
            StockQuantity AS stock_quantity,
            Status AS status
          FROM dbo.ProductVariants
          WHERE ProductId = @productId
            AND Status IN ('active', 'out_of_stock')
          ORDER BY Id ASC
        `),

      pool.request()
        .input("productId", sql.Int, productId)
        .query(`
          SELECT
            Id AS id,
            SpecGroup AS spec_group,
            SpecName AS spec_name,
            SpecValue AS spec_value,
            SortOrder AS sort_order
          FROM dbo.ProductSpecs
          WHERE ProductId = @productId
          ORDER BY SortOrder ASC, Id ASC
        `),
    ]);

  const { raw_specifications, ...productRest } = product as Record<string, unknown>;
  const specsMap = parseSpecificationsJson(raw_specifications);
  // Giữ tương thích ngược mảng specifications cho Frontend hiện tại, đồng thời trả specs (object) đã parse sẵn
  const legacySpecs =
    specsResult.recordset.length > 0
      ? specsResult.recordset
      : specsObjectToLegacyArray(specsMap);

  return {
    ...productRest,
    warranty_months: Number(productRest.warranty_months ?? 12),
    specs: specsMap,
    images: imagesResult.recordset,
    variants: variantsResult.recordset,
    specifications: legacySpecs,
  };
}
