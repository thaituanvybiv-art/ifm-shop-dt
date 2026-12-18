/* SQL Server legacy script. For MySQL, use database/mysql-schema.sql; do not run this file in MySQL. */
/*
  IFM Shop demo data seed
  Creates 10 demo products with category, brand, image, specifications,
  and color/version variants. Safe to run more than once.
  Run this after the shop_dientu schema has been created.
*/
USE [shop_dientu];
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
  BEGIN TRANSACTION;

  DECLARE @CategorySeed TABLE (Name nvarchar(100), Slug varchar(120));
  INSERT INTO @CategorySeed (Name, Slug) VALUES
    (N'Điện thoại', 'dien-thoai'),
    (N'Laptop', 'laptop'),
    (N'Tablet', 'tablet'),
    (N'Tivi', 'tivi'),
    (N'Đồng hồ', 'dong-ho'),
    (N'Camera', 'camera'),
    (N'Âm thanh', 'am-thanh'),
    (N'Phụ kiện', 'phu-kien');

  INSERT INTO dbo.Categories (Name, Slug, CreatedAt)
  SELECT s.Name, s.Slug, SYSUTCDATETIME()
  FROM @CategorySeed s
  WHERE NOT EXISTS (SELECT 1 FROM dbo.Categories c WHERE c.Name = s.Name OR c.Slug = s.Slug);

  DECLARE @BrandSeed TABLE (Name nvarchar(120), Slug varchar(150), Description nvarchar(500));
  INSERT INTO @BrandSeed (Name, Slug, Description) VALUES
    (N'Apple', 'apple', N'Sản phẩm Apple: iPhone, iPad và Apple Watch.'),
    (N'Samsung', 'samsung', N'Smartphone, tablet và tivi Samsung.'),
    (N'Xiaomi', 'xiaomi', N'Thiết bị di động Xiaomi.'),
    (N'ASUS', 'asus', N'Laptop ASUS cho học tập và công việc.'),
    (N'Lenovo', 'lenovo', N'Laptop Lenovo cho công việc và giải trí.'),
    (N'LG', 'lg', N'Tivi LG cho không gian giải trí gia đình.'),
    (N'Canon', 'canon', N'Máy ảnh Canon cho sáng tạo nội dung.'),
    (N'Sony', 'sony', N'Thiết bị âm thanh và hình ảnh Sony.');

  INSERT INTO dbo.Brands (Name, Slug, LogoUrl, Description, Status, CreatedAt, UpdatedAt)
  SELECT s.Name, s.Slug, NULL, s.Description, 'active', SYSUTCDATETIME(), SYSUTCDATETIME()
  FROM @BrandSeed s
  WHERE NOT EXISTS (SELECT 1 FROM dbo.Brands b WHERE b.Name = s.Name OR b.Slug = s.Slug);

  DECLARE @RoleSeed TABLE (Name nvarchar(60), Code varchar(60), Description nvarchar(250));
  INSERT INTO @RoleSeed (Name, Code, Description) VALUES
    (N'Khách hàng', 'CUSTOMER', N'Tài khoản mua hàng.'),
    (N'Quản trị viên', 'ADMIN', N'Quản lý cửa hàng.'),
    (N'Nhân viên bán hàng', 'SALES', N'Quản lý đơn hàng, khách hàng và yêu cầu đổi trả.'),
    (N'Nhân viên kho', 'WAREHOUSE', N'Quản lý tồn kho, nhập hàng, kiểm kê và bàn giao.');

  INSERT INTO dbo.Roles (Name, Code, Description, CreatedAt)
  SELECT s.Name, s.Code, s.Description, SYSUTCDATETIME()
  FROM @RoleSeed s
  WHERE NOT EXISTS (SELECT 1 FROM dbo.Roles r WHERE r.Code = s.Code);

  DECLARE @ShippingSeed TABLE (
    Name nvarchar(120), Code varchar(40), Description nvarchar(300),
    BaseFee decimal(18,2), FreeShippingThreshold decimal(18,2), MinDays int, MaxDays int
  );
  INSERT INTO @ShippingSeed VALUES
    (N'Giao hàng tiêu chuẩn', 'STANDARD', N'Giao hàng toàn quốc.', 30000, 1000000, 2, 5),
    (N'Giao hàng nhanh', 'EXPRESS', N'Ưu tiên xử lý và giao hàng nhanh.', 50000, 2000000, 1, 2);

  INSERT INTO dbo.ShippingMethods (Name, Code, Description, BaseFee, FreeShippingThreshold, EstimatedMinDays, EstimatedMaxDays, Status, CreatedAt, UpdatedAt)
  SELECT s.Name, s.Code, s.Description, s.BaseFee, s.FreeShippingThreshold, s.MinDays, s.MaxDays, 'active', SYSUTCDATETIME(), SYSUTCDATETIME()
  FROM @ShippingSeed s
  WHERE NOT EXISTS (SELECT 1 FROM dbo.ShippingMethods m WHERE m.Code = s.Code);

  DECLARE @ProductSeed TABLE (
    Slug varchar(220), Name nvarchar(200), CategorySlug varchar(120), BrandSlug varchar(150),
    Description nvarchar(max), Price decimal(14,2), ImageUrl nvarchar(1000)
  );
  INSERT INTO @ProductSeed (Slug, Name, CategorySlug, BrandSlug, Description, Price, ImageUrl) VALUES
    ('iphone-16-pro-demo', N'iPhone 16 Pro', 'dien-thoai', 'apple', N'iPhone Pro với camera chuyên nghiệp, màn hình sáng rõ và hiệu năng mạnh cho công việc lẫn giải trí.', 28990000, N'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=1000&q=85'),
    ('samsung-galaxy-s25-ultra-demo', N'Samsung Galaxy S25 Ultra', 'dien-thoai', 'samsung', N'Smartphone cao cấp với màn hình lớn, bút S Pen và hệ thống camera đa dụng.', 34990000, N'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1000&q=85'),
    ('xiaomi-15-5g-demo', N'Xiaomi 15 5G', 'dien-thoai', 'xiaomi', N'Điện thoại flagship nhỏ gọn với màn hình sắc nét, sạc nhanh và camera linh hoạt.', 22990000, N'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=1000&q=85'),
    ('asus-vivobook-14-oled-demo', N'ASUS Vivobook 14 OLED', 'laptop', 'asus', N'Laptop mỏng nhẹ với màn hình OLED, phù hợp học tập, văn phòng và làm việc linh hoạt.', 18990000, N'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=85'),
    ('lenovo-loq-15-demo', N'Lenovo LOQ 15 Gaming', 'laptop', 'lenovo', N'Laptop hiệu năng cao với đồ họa rời và tản nhiệt tối ưu cho chơi game, sáng tạo nội dung.', 24990000, N'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=85'),
    ('ipad-air-11-wifi-demo', N'iPad Air 11 inch Wi-Fi', 'tablet', 'apple', N'Máy tính bảng mỏng nhẹ cho học tập, ghi chú, vẽ sáng tạo và giải trí.', 15990000, N'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=1000&q=85'),
    ('samsung-smart-tv-55-demo', N'Samsung Smart TV 4K 55 inch', 'tivi', 'samsung', N'Smart TV 4K với hình ảnh sắc nét, giao diện giải trí dễ sử dụng và thiết kế viền mỏng.', 14990000, N'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=1000&q=85'),
    ('apple-watch-series-10-demo', N'Apple Watch Series 10 GPS', 'dong-ho', 'apple', N'Đồng hồ thông minh theo dõi vận động và sức khỏe, đồng bộ với iPhone.', 10990000, N'https://images.unsplash.com/photo-1434493789847-2f02dc6ca35d?auto=format&fit=crop&w=1000&q=85'),
    ('canon-eos-r50-demo', N'Canon EOS R50 Kit', 'camera', 'canon', N'Máy ảnh mirrorless nhỏ gọn, lấy nét nhanh, phù hợp chụp ảnh và sáng tạo nội dung.', 18990000, N'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85'),
    ('sony-wh-1000xm5-demo', N'Sony WH-1000XM5', 'am-thanh', 'sony', N'Tai nghe chụp tai chống ồn chủ động, âm thanh cân bằng và đeo thoải mái khi di chuyển.', 7990000, N'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=85');

  UPDATE p
  SET p.CategoryId = c.Id, p.BrandId = b.Id, p.Name = s.Name, p.Description = s.Description,
      p.Price = s.Price, p.ImageUrl = s.ImageUrl, p.Status = 'active', p.UpdatedAt = SYSUTCDATETIME()
  FROM dbo.Products p
  INNER JOIN @ProductSeed s ON s.Slug = p.Slug
  INNER JOIN dbo.Categories c ON c.Slug = s.CategorySlug
  INNER JOIN dbo.Brands b ON b.Slug = s.BrandSlug;

  INSERT INTO dbo.Products (CategoryId, Name, Slug, Description, Price, StockQuantity, ImageUrl, Status, CreatedAt, UpdatedAt, BrandId)
  SELECT c.Id, s.Name, s.Slug, s.Description, s.Price, 0, s.ImageUrl, 'active', SYSUTCDATETIME(), SYSUTCDATETIME(), b.Id
  FROM @ProductSeed s
  INNER JOIN dbo.Categories c ON c.Slug = s.CategorySlug
  INNER JOIN dbo.Brands b ON b.Slug = s.BrandSlug
  WHERE NOT EXISTS (SELECT 1 FROM dbo.Products p WHERE p.Slug = s.Slug);

  DECLARE @VariantSeed TABLE (
    ProductSlug varchar(220), SKU nvarchar(100), VariantName nvarchar(150),
    Color nvarchar(80), RAM nvarchar(80), Storage nvarchar(80), Size nvarchar(80),
    Price decimal(18,2), StockQuantity int
  );
  INSERT INTO @VariantSeed VALUES
    ('iphone-16-pro-demo', N'DEMO-IP16P-256-DESERT', N'256 GB / Titan sa mạc', N'Titan sa mạc', N'8 GB', N'256 GB', NULL, 28990000, 6),
    ('iphone-16-pro-demo', N'DEMO-IP16P-256-NATURAL', N'256 GB / Titan tự nhiên', N'Titan tự nhiên', N'8 GB', N'256 GB', NULL, 28990000, 0),
    ('iphone-16-pro-demo', N'DEMO-IP16P-512-DESERT', N'512 GB / Titan sa mạc', N'Titan sa mạc', N'8 GB', N'512 GB', NULL, 33990000, 4),
    ('iphone-16-pro-demo', N'DEMO-IP16P-512-NATURAL', N'512 GB / Titan tự nhiên', N'Titan tự nhiên', N'8 GB', N'512 GB', NULL, 33990000, 3),
    ('samsung-galaxy-s25-ultra-demo', N'DEMO-S25U-256-BLACK', N'256 GB / Đen Titan', N'Đen Titan', N'12 GB', N'256 GB', NULL, 34990000, 5),
    ('samsung-galaxy-s25-ultra-demo', N'DEMO-S25U-256-GRAY', N'256 GB / Xám Titan', N'Xám Titan', N'12 GB', N'256 GB', NULL, 34990000, 3),
    ('samsung-galaxy-s25-ultra-demo', N'DEMO-S25U-512-BLACK', N'512 GB / Đen Titan', N'Đen Titan', N'12 GB', N'512 GB', NULL, 38990000, 2),
    ('samsung-galaxy-s25-ultra-demo', N'DEMO-S25U-512-GRAY', N'512 GB / Xám Titan', N'Xám Titan', N'12 GB', N'512 GB', NULL, 38990000, 0),
    ('xiaomi-15-5g-demo', N'DEMO-XM15-256-BLACK', N'256 GB / Đen', N'Đen', N'12 GB', N'256 GB', NULL, 22990000, 5),
    ('xiaomi-15-5g-demo', N'DEMO-XM15-256-GREEN', N'256 GB / Xanh', N'Xanh', N'12 GB', N'256 GB', NULL, 22990000, 2),
    ('xiaomi-15-5g-demo', N'DEMO-XM15-512-BLACK', N'512 GB / Đen', N'Đen', N'12 GB', N'512 GB', NULL, 25490000, 3),
    ('xiaomi-15-5g-demo', N'DEMO-XM15-512-GREEN', N'512 GB / Xanh', N'Xanh', N'12 GB', N'512 GB', NULL, 25490000, 4),
    ('asus-vivobook-14-oled-demo', N'DEMO-ASUS-VB14-512-SILVER', N'16 GB RAM / 512 GB / Bạc', N'Bạc', N'16 GB', N'512 GB', N'14 inch', 18990000, 5),
    ('asus-vivobook-14-oled-demo', N'DEMO-ASUS-VB14-512-BLACK', N'16 GB RAM / 512 GB / Đen', N'Đen', N'16 GB', N'512 GB', N'14 inch', 18990000, 2),
    ('asus-vivobook-14-oled-demo', N'DEMO-ASUS-VB14-1TB-SILVER', N'16 GB RAM / 1 TB / Bạc', N'Bạc', N'16 GB', N'1 TB', N'14 inch', 21990000, 3),
    ('asus-vivobook-14-oled-demo', N'DEMO-ASUS-VB14-1TB-BLACK', N'16 GB RAM / 1 TB / Đen', N'Đen', N'16 GB', N'1 TB', N'14 inch', 21990000, 0),
    ('lenovo-loq-15-demo', N'DEMO-LOQ15-512-GRAY', N'16 GB RAM / 512 GB / Xám', N'Xám', N'16 GB', N'512 GB', N'15.6 inch', 24990000, 4),
    ('lenovo-loq-15-demo', N'DEMO-LOQ15-512-BLACK', N'16 GB RAM / 512 GB / Đen', N'Đen', N'16 GB', N'512 GB', N'15.6 inch', 24990000, 2),
    ('lenovo-loq-15-demo', N'DEMO-LOQ15-1TB-GRAY', N'24 GB RAM / 1 TB / Xám', N'Xám', N'24 GB', N'1 TB', N'15.6 inch', 30490000, 3),
    ('lenovo-loq-15-demo', N'DEMO-LOQ15-1TB-BLACK', N'24 GB RAM / 1 TB / Đen', N'Đen', N'24 GB', N'1 TB', N'15.6 inch', 30490000, 1),
    ('ipad-air-11-wifi-demo', N'DEMO-IPADAIR-128-BLUE', N'128 GB / Xanh', N'Xanh', N'8 GB', N'128 GB', N'11 inch', 15990000, 4),
    ('ipad-air-11-wifi-demo', N'DEMO-IPADAIR-128-PURPLE', N'128 GB / Tím', N'Tím', N'8 GB', N'128 GB', N'11 inch', 15990000, 2),
    ('ipad-air-11-wifi-demo', N'DEMO-IPADAIR-256-BLUE', N'256 GB / Xanh', N'Xanh', N'8 GB', N'256 GB', N'11 inch', 19490000, 3),
    ('ipad-air-11-wifi-demo', N'DEMO-IPADAIR-256-PURPLE', N'256 GB / Tím', N'Tím', N'8 GB', N'256 GB', N'11 inch', 19490000, 0),
    ('samsung-smart-tv-55-demo', N'DEMO-TV-SAMSUNG-55', N'55 inch / Đen', N'Đen', NULL, NULL, N'55 inch', 14990000, 3),
    ('samsung-smart-tv-55-demo', N'DEMO-TV-SAMSUNG-65', N'65 inch / Đen', N'Đen', NULL, NULL, N'65 inch', 21990000, 2),
    ('apple-watch-series-10-demo', N'DEMO-AW10-42-BLACK', N'42 mm / Đen bóng', N'Đen bóng', NULL, NULL, N'42 mm', 10990000, 3),
    ('apple-watch-series-10-demo', N'DEMO-AW10-42-PINK', N'42 mm / Vàng hồng', N'Vàng hồng', NULL, NULL, N'42 mm', 10990000, 2),
    ('apple-watch-series-10-demo', N'DEMO-AW10-46-BLACK', N'46 mm / Đen bóng', N'Đen bóng', NULL, NULL, N'46 mm', 11990000, 2),
    ('apple-watch-series-10-demo', N'DEMO-AW10-46-PINK', N'46 mm / Vàng hồng', N'Vàng hồng', NULL, NULL, N'46 mm', 11990000, 0),
    ('canon-eos-r50-demo', N'DEMO-CANON-R50-BODY', N'Thân máy / Đen', N'Đen', NULL, N'Thân máy', NULL, 18990000, 2),
    ('canon-eos-r50-demo', N'DEMO-CANON-R50-KIT', N'Kit 18-45 mm / Đen', N'Đen', NULL, N'Kèm ống kính 18-45 mm', NULL, 21490000, 3),
    ('sony-wh-1000xm5-demo', N'DEMO-SONY-XM5-BLACK', N'Bluetooth / Đen', N'Đen', NULL, N'Bluetooth', NULL, 7990000, 4),
    ('sony-wh-1000xm5-demo', N'DEMO-SONY-XM5-SILVER', N'Bluetooth / Bạc', N'Bạc', NULL, N'Bluetooth', NULL, 7990000, 0);

  UPDATE pv
  SET pv.ProductId = p.Id, pv.VariantName = v.VariantName, pv.Color = v.Color,
      pv.RAM = v.RAM, pv.Storage = v.Storage, pv.Size = v.Size, pv.Price = v.Price,
      pv.StockQuantity = v.StockQuantity,
      pv.Status = CASE WHEN v.StockQuantity > 0 THEN 'active' ELSE 'out_of_stock' END,
      pv.UpdatedAt = SYSUTCDATETIME()
  FROM dbo.ProductVariants pv
  INNER JOIN @VariantSeed v ON v.SKU = pv.SKU
  INNER JOIN dbo.Products p ON p.Slug = v.ProductSlug;

  INSERT INTO dbo.ProductVariants (ProductId, SKU, VariantName, Color, RAM, Storage, Size, Price, StockQuantity, Status, CreatedAt, UpdatedAt)
  SELECT p.Id, v.SKU, v.VariantName, v.Color, v.RAM, v.Storage, v.Size, v.Price, v.StockQuantity,
         CASE WHEN v.StockQuantity > 0 THEN 'active' ELSE 'out_of_stock' END,
         SYSUTCDATETIME(), SYSUTCDATETIME()
  FROM @VariantSeed v
  INNER JOIN dbo.Products p ON p.Slug = v.ProductSlug
  WHERE NOT EXISTS (SELECT 1 FROM dbo.ProductVariants pv WHERE pv.SKU = v.SKU);

  UPDATE p
  SET p.StockQuantity = COALESCE(v.TotalStock, 0), p.UpdatedAt = SYSUTCDATETIME()
  FROM dbo.Products p
  INNER JOIN @ProductSeed s ON s.Slug = p.Slug
  OUTER APPLY (SELECT SUM(pv.StockQuantity) AS TotalStock FROM dbo.ProductVariants pv WHERE pv.ProductId = p.Id AND pv.Status IN ('active', 'out_of_stock')) v;

  INSERT INTO dbo.ProductImages (ProductId, ImageUrl, AltText, IsPrimary, SortOrder, CreatedAt)
  SELECT p.Id, s.ImageUrl, s.Name, 1, 0, SYSUTCDATETIME()
  FROM @ProductSeed s
  INNER JOIN dbo.Products p ON p.Slug = s.Slug
  WHERE NOT EXISTS (SELECT 1 FROM dbo.ProductImages pi WHERE pi.ProductId = p.Id AND pi.ImageUrl = s.ImageUrl);

  INSERT INTO dbo.ProductSpecs (ProductId, SpecGroup, SpecName, SpecValue, SortOrder)
  SELECT p.Id, spec.SpecGroup, spec.SpecName, spec.SpecValue, spec.SortOrder
  FROM @ProductSeed s
  INNER JOIN dbo.Products p ON p.Slug = s.Slug
  INNER JOIN dbo.Categories c ON c.Slug = s.CategorySlug
  INNER JOIN dbo.Brands b ON b.Slug = s.BrandSlug
  CROSS APPLY (VALUES
    (N'Thông tin', N'Danh mục', c.Name, 1),
    (N'Thông tin', N'Thương hiệu', b.Name, 2),
    (N'Chính sách', N'Bảo hành', N'12 tháng chính hãng', 3)
  ) spec(SpecGroup, SpecName, SpecValue, SortOrder)
  WHERE NOT EXISTS (SELECT 1 FROM dbo.ProductSpecs ps WHERE ps.ProductId = p.Id AND ps.SpecName = spec.SpecName);

  COMMIT TRANSACTION;

  SELECT COUNT(*) AS DemoProductCount
  FROM dbo.Products
  WHERE Slug IN (SELECT Slug FROM @ProductSeed);
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;
