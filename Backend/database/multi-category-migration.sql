-- =============================================================================
-- IFM Shop - Stage 1 Migration: Multi-Category Electronics Store (MySQL 8.0+)
-- Mở rộng từ Điện thoại sang đa ngành hàng: Điện thoại, Laptop, Tivi, Phụ kiện
-- An toàn chạy lại nhiều lần (idempotent), không ảnh hưởng dữ liệu điện thoại cũ.
-- =============================================================================

USE `shop_dientu`;
SET NAMES utf8mb4;

-- 1. Đảm bảo 4 danh mục cốt lõi tồn tại và đang hoạt động
INSERT INTO `Categories` (`Name`, `Slug`, `Description`, `Status`)
VALUES
  ('Điện thoại', 'dien-thoai', 'Smartphone chính hãng Apple, Samsung, Xiaomi, OPPO, vivo, realme, Google Pixel', 'active'),
  ('Laptop', 'laptop', 'Laptop học tập, văn phòng, đồ họa và gaming chính hãng', 'active'),
  ('Tivi', 'tivi', 'Smart Tivi QLED, OLED, 4K chính hãng Samsung, LG, Sony, TCL', 'active'),
  ('Phụ kiện', 'phu-kien', 'Sạc nhanh, tai nghe, cáp sạc và phụ kiện công nghệ chính hãng', 'active')
ON DUPLICATE KEY UPDATE
  `Name` = VALUES(`Name`),
  `Status` = 'active',
  `UpdatedAt` = CURRENT_TIMESTAMP;

-- 2. Thêm cột Specifications (JSON) và WarrantyMonths (INT) vào bảng Products nếu chưa có
DROP PROCEDURE IF EXISTS `sp_migrate_products_multicategory`;
DELIMITER //
CREATE PROCEDURE `sp_migrate_products_multicategory`()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Products' AND COLUMN_NAME = 'Specifications'
  ) THEN
    ALTER TABLE `Products`
      ADD COLUMN `Specifications` JSON NULL COMMENT 'Thông số kỹ thuật linh hoạt theo từng danh mục' AFTER `Description`;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Products' AND COLUMN_NAME = 'WarrantyMonths'
  ) THEN
    ALTER TABLE `Products`
      ADD COLUMN `WarrantyMonths` INT NOT NULL DEFAULT 12 COMMENT 'Số tháng bảo hành chính hãng' AFTER `Specifications`,
      ADD CONSTRAINT `CK_Products_WarrantyMonths` CHECK (`WarrantyMonths` >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Products' AND INDEX_NAME = 'IX_Products_Category_Status'
  ) THEN
    ALTER TABLE `Products`
      ADD KEY `IX_Products_Category_Status` (`CategoryId`, `Status`);
  END IF;
END //
DELIMITER ;
CALL `sp_migrate_products_multicategory`();
DROP PROCEDURE IF EXISTS `sp_migrate_products_multicategory`;

-- 3. Đồng bộ dữ liệu thông số cũ từ bảng ProductSpecs sang Products.Specifications cho các điện thoại đang có
UPDATE `Products` p
JOIN (
  SELECT `ProductId`, JSON_OBJECTAGG(`SpecName`, `SpecValue`) AS specs_json
  FROM `ProductSpecs`
  WHERE `SpecName` IS NOT NULL AND `SpecName` <> ''
  GROUP BY `ProductId`
) ps ON ps.`ProductId` = p.`Id`
SET p.`Specifications` = ps.`specs_json`
WHERE p.`Specifications` IS NULL;

-- 4. Nạp dữ liệu mẫu cho Laptop (3), Tivi (3) và Phụ kiện (2)
SET @cat_laptop = (SELECT `Id` FROM `Categories` WHERE `Slug` = 'laptop' LIMIT 1);
SET @cat_tivi   = (SELECT `Id` FROM `Categories` WHERE `Slug` = 'tivi' LIMIT 1);
SET @cat_pk     = (SELECT `Id` FROM `Categories` WHERE `Slug` = 'phu-kien' LIMIT 1);

SET @brand_apple   = (SELECT `Id` FROM `Brands` WHERE `Slug` = 'apple' LIMIT 1);
SET @brand_asus    = (SELECT `Id` FROM `Brands` WHERE `Slug` = 'asus' LIMIT 1);
SET @brand_dell    = (SELECT `Id` FROM `Brands` WHERE `Slug` = 'dell' LIMIT 1);
SET @brand_samsung = (SELECT `Id` FROM `Brands` WHERE `Slug` = 'samsung' LIMIT 1);
SET @brand_lg      = (SELECT `Id` FROM `Brands` WHERE `Slug` = 'lg' LIMIT 1);
SET @brand_sony    = (SELECT `Id` FROM `Brands` WHERE `Slug` = 'sony' LIMIT 1);
SET @brand_anker   = (SELECT `Id` FROM `Brands` WHERE `Slug` = 'anker' LIMIT 1);

INSERT INTO `Products` (
  `CategoryId`, `BrandId`, `Name`, `Slug`, `Description`,
  `Specifications`, `WarrantyMonths`, `Price`, `StockQuantity`, `ImageUrl`,
  `Status`, `IsNew`, `IsFeatured`, `FeaturedSortOrder`, `DiscountPercent`
) VALUES
-- === LAPTOP ===
(
  @cat_laptop, COALESCE(@brand_apple, 1),
  'MacBook Air M3 13 inch 16GB/256GB',
  'macbook-air-m3-13-inch-16gb-256gb',
  'Laptop siêu mỏng nhẹ với chip Apple M3 8 nhân, màn hình Liquid Retina 13.6 inch sắc nét và thời lượng pin lên đến 18 giờ.',
  JSON_OBJECT(
    'CPU', 'Apple M3 8 nhân (4 nhân hiệu năng + 4 nhân tiết kiệm)',
    'GPU', 'GPU 8 nhân tích hợp',
    'RAM', '16GB Unified Memory',
    'Ổ cứng', '256GB SSD NVMe',
    'Màn hình', '13.6 inch Liquid Retina (2560 x 1664), 500 nits',
    'Trọng lượng', '1.24 kg',
    'Pin', '52.6 Wh (lên đến 18 giờ)',
    'Hệ điều hành', 'macOS Sequoia'
  ),
  12, 27990000, 15,
  'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=85',
  'active', 1, 1, 10, 5.00
),
(
  @cat_laptop, COALESCE(@brand_asus, 1),
  'ASUS ROG Strix G16 Intel Core i7 RTX 4060',
  'asus-rog-strix-g16-i7-rtx-4060',
  'Laptop gaming hiệu năng cao với CPU Intel Core i7-13650HX, card đồ họa RTX 4060 8GB và màn hình 165Hz chuẩn màu sRGB.',
  JSON_OBJECT(
    'CPU', 'Intel Core i7-13650HX (14 nhân, 20 luồng)',
    'GPU', 'NVIDIA GeForce RTX 4060 8GB GDDR6',
    'RAM', '16GB DDR5 4800MHz (nâng cấp tối đa 32GB)',
    'Ổ cứng', '512GB SSD PCIe 4.0 NVMe',
    'Màn hình', '16 inch FHD+ (1920 x 1200), 165Hz, 100% sRGB',
    'Trọng lượng', '2.5 kg',
    'Pin', '90 Wh 4-cell',
    'Hệ điều hành', 'Windows 11 Home'
  ),
  24, 34990000, 10,
  'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=1000&q=85',
  'active', 1, 0, 0, 8.00
),
(
  @cat_laptop, COALESCE(@brand_dell, 1),
  'Dell XPS 13 9340 Core Ultra 7 OLED',
  'dell-xps-13-9340-core-ultra-7-oled',
  'Ultrabook cao cấp khung nhôm CNC nguyên khối, màn hình cảm ứng OLED 3K viền siêu mỏng InfinityEdge và chip Intel Core Ultra 7 tích hợp NPU AI.',
  JSON_OBJECT(
    'CPU', 'Intel Core Ultra 7 155H (16 nhân, tích hợp Intel AI Boost)',
    'GPU', 'Intel Arc Graphics',
    'RAM', '16GB LPDDR5x 7467MHz',
    'Ổ cứng', '512GB SSD PCIe Gen 4',
    'Màn hình', '13.4 inch OLED 3K (2880 x 1800), cảm ứng, 60Hz',
    'Trọng lượng', '1.19 kg',
    'Pin', '55 Wh',
    'Hệ điều hành', 'Windows 11 Home'
  ),
  24, 39990000, 8,
  'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=1000&q=85',
  'active', 0, 1, 11, NULL
),

-- === TIVI ===
(
  @cat_tivi, COALESCE(@brand_samsung, 1),
  'Smart Tivi Samsung QLED 4K 55 inch Q70D',
  'smart-tivi-samsung-qled-4k-55-inch-q70d',
  'Smart Tivi QLED 4K 55 inch trang bị bộ xử lý Quantum 4K, tần số quét thực 120Hz Motion Xcelerator tối ưu phim ảnh và chơi game PS5.',
  JSON_OBJECT(
    'Kích thước màn hình', '55 inch',
    'Độ phân giải', '4K Ultra HD (3840 x 2160)',
    'Công nghệ màn hình', 'QLED Quantum Dot, Dual LED',
    'Tần số quét', '120Hz',
    'Hệ điều hành', 'Tizen OS',
    'Công suất loa', '20W (OTS Lite, Q-Symphony)',
    'Cổng kết nối', '4x HDMI 2.1, 2x USB, Wi-Fi 5, Bluetooth 5.2'
  ),
  24, 15990000, 12,
  'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=1000&q=85',
  'active', 1, 1, 12, 10.00
),
(
  @cat_tivi, COALESCE(@brand_lg, 1),
  'Smart Tivi LG OLED evo 4K 65 inch C4',
  'smart-tivi-lg-oled-evo-4k-65-inch-c4',
  'Tivi OLED evo 65 inch với độ tương phản tuyệt đối, chip xử lý Alpha 9 AI Gen 7, hỗ trợ Dolby Vision, Dolby Atmos và tần số quét 144Hz.',
  JSON_OBJECT(
    'Kích thước màn hình', '65 inch',
    'Độ phân giải', '4K Ultra HD (3840 x 2160)',
    'Công nghệ màn hình', 'OLED evo tự phát sáng, Brightness Booster',
    'Tần số quét', '120Hz (hỗ trợ VRR 144Hz)',
    'Hệ điều hành', 'webOS 24',
    'Công suất loa', '40W (2.2 kênh, Dolby Atmos)',
    'Cổng kết nối', '4x HDMI 2.1, 3x USB, Wi-Fi, Bluetooth 5.1'
  ),
  24, 38990000, 7,
  'https://images.unsplash.com/photo-1461151304267-38535e780c79?auto=format&fit=crop&w=1000&q=85',
  'active', 1, 0, 0, 7.00
),
(
  @cat_tivi, COALESCE(@brand_sony, 1),
  'Google Tivi Sony Bravia 4K 55 inch S30',
  'google-tivi-sony-bravia-4k-55-inch-s30',
  'Google Tivi Sony 55 inch sở hữu bộ xử lý 4K HDR X1, công nghệ màu sắc Triluminos PRO và hệ thống loa X-Balanced Speaker trong trẻo.',
  JSON_OBJECT(
    'Kích thước màn hình', '55 inch',
    'Độ phân giải', '4K Ultra HD (3840 x 2160)',
    'Công nghệ màn hình', 'LED nền trực tiếp, Triluminos PRO, 4K X-Reality PRO',
    'Tần số quét', '60Hz',
    'Hệ điều hành', 'Google TV',
    'Công suất loa', '20W (X-Balanced Speaker, Dolby Atmos)',
    'Cổng kết nối', '4x HDMI, 2x USB, Wi-Fi 6, Bluetooth 5.3'
  ),
  24, 17490000, 9,
  'https://images.unsplash.com/photo-1558888401-3cc1de77652d?auto=format&fit=crop&w=1000&q=85',
  'active', 0, 0, 0, NULL
),

-- === PHỤ KIỆN ===
(
  @cat_pk, COALESCE(@brand_anker, 1),
  'Củ sạc nhanh Anker Nano II 65W GaN 3 cổng',
  'cu-sac-nhanh-anker-nano-ii-65w-gan-3-cong',
  'Củ sạc nhanh công nghệ GaN II siêu nhỏ gọn công suất 65W, 2 cổng USB-C + 1 cổng USB-A, sạc cùng lúc laptop, điện thoại và tai nghe.',
  JSON_OBJECT(
    'Công suất tối đa', '65W (PowerIQ 3.0, PD / PPS)',
    'Số cổng sạc', '2x USB-C + 1x USB-A',
    'Công nghệ', 'GaN II chống quá nhiệt ActiveShield',
    'Tương thích', 'MacBook Air, Laptop USB-C, iPhone, Samsung, Xiaomi',
    'Trọng lượng', '132 g'
  ),
  18, 990000, 40,
  'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=1000&q=85',
  'active', 1, 0, 0, 12.00
),
(
  @cat_pk, COALESCE(@brand_apple, 1),
  'Tai nghe Apple AirPods Pro 2 (USB-C)',
  'tai-nghe-apple-airpods-pro-2-usb-c',
  'Tai nghe không dây chống ồn chủ động thế hệ mới với chip Apple H2, âm thanh thích ứng Adaptive Audio và hộp sạc MagSafe chuẩn USB-C.',
  JSON_OBJECT(
    'Chip xử lý', 'Apple H2',
    'Chống ồn', 'Chống ồn chủ động ANC & Xuyên âm thích ứng',
    'Thời lượng pin', '6 giờ nghe nhạc (30 giờ cùng hộp sạc)',
    'Cổng sạc', 'USB-C & MagSafe không dây',
    'Chống nước', 'IP54 (tai nghe và hộp sạc)'
  ),
  12, 5790000, 25,
  'https://images.unsplash.com/photo-1606841837239-c5a1a4a07af7?auto=format&fit=crop&w=1000&q=85',
  'active', 0, 1, 13, 5.00
)
ON DUPLICATE KEY UPDATE
  `CategoryId` = VALUES(`CategoryId`),
  `BrandId` = VALUES(`BrandId`),
  `Name` = VALUES(`Name`),
  `Description` = VALUES(`Description`),
  `Specifications` = VALUES(`Specifications`),
  `WarrantyMonths` = VALUES(`WarrantyMonths`),
  `Price` = VALUES(`Price`),
  `ImageUrl` = VALUES(`ImageUrl`),
  `UpdatedAt` = CURRENT_TIMESTAMP;

-- 5. Tạo biến thể mặc định trong ProductVariants cho các sản phẩm mới (để giỏ hàng & tồn kho hoạt động đồng bộ)
INSERT INTO `ProductVariants` (`ProductId`, `SKU`, `VariantName`, `Color`, `RAM`, `Storage`, `Size`, `Price`, `StockQuantity`, `Status`)
SELECT p.`Id`, 'LAP-MBA-M3-16-256', 'Midnight · 16GB / 256GB', 'Midnight', '16GB', '256GB', '13.6 inch', p.`Price`, p.`StockQuantity`, 'active'
FROM `Products` p WHERE p.`Slug` = 'macbook-air-m3-13-inch-16gb-256gb'
ON DUPLICATE KEY UPDATE `Price` = VALUES(`Price`);

INSERT INTO `ProductVariants` (`ProductId`, `SKU`, `VariantName`, `Color`, `RAM`, `Storage`, `Size`, `Price`, `StockQuantity`, `Status`)
SELECT p.`Id`, 'LAP-ROG-G16-16-512', 'Eclipse Gray · 16GB / 512GB', 'Eclipse Gray', '16GB', '512GB', '16 inch', p.`Price`, p.`StockQuantity`, 'active'
FROM `Products` p WHERE p.`Slug` = 'asus-rog-strix-g16-i7-rtx-4060'
ON DUPLICATE KEY UPDATE `Price` = VALUES(`Price`);

INSERT INTO `ProductVariants` (`ProductId`, `SKU`, `VariantName`, `Color`, `RAM`, `Storage`, `Size`, `Price`, `StockQuantity`, `Status`)
SELECT p.`Id`, 'LAP-XPS13-16-512', 'Platinum · 16GB / 512GB', 'Platinum', '16GB', '512GB', '13.4 inch', p.`Price`, p.`StockQuantity`, 'active'
FROM `Products` p WHERE p.`Slug` = 'dell-xps-13-9340-core-ultra-7-oled'
ON DUPLICATE KEY UPDATE `Price` = VALUES(`Price`);

INSERT INTO `ProductVariants` (`ProductId`, `SKU`, `VariantName`, `Color`, `RAM`, `Storage`, `Size`, `Price`, `StockQuantity`, `Status`)
SELECT p.`Id`, 'TV-SS-Q70D-55', 'Đen · 55 inch 4K QLED', 'Đen', NULL, NULL, '55 inch', p.`Price`, p.`StockQuantity`, 'active'
FROM `Products` p WHERE p.`Slug` = 'smart-tivi-samsung-qled-4k-55-inch-q70d'
ON DUPLICATE KEY UPDATE `Price` = VALUES(`Price`);

INSERT INTO `ProductVariants` (`ProductId`, `SKU`, `VariantName`, `Color`, `RAM`, `Storage`, `Size`, `Price`, `StockQuantity`, `Status`)
SELECT p.`Id`, 'TV-LG-C4-65', 'Đen · 65 inch 4K OLED', 'Đen', NULL, NULL, '65 inch', p.`Price`, p.`StockQuantity`, 'active'
FROM `Products` p WHERE p.`Slug` = 'smart-tivi-lg-oled-evo-4k-65-inch-c4'
ON DUPLICATE KEY UPDATE `Price` = VALUES(`Price`);

INSERT INTO `ProductVariants` (`ProductId`, `SKU`, `VariantName`, `Color`, `RAM`, `Storage`, `Size`, `Price`, `StockQuantity`, `Status`)
SELECT p.`Id`, 'TV-SN-S30-55', 'Đen · 55 inch 4K Google TV', 'Đen', NULL, NULL, '55 inch', p.`Price`, p.`StockQuantity`, 'active'
FROM `Products` p WHERE p.`Slug` = 'google-tivi-sony-bravia-4k-55-inch-s30'
ON DUPLICATE KEY UPDATE `Price` = VALUES(`Price`);

INSERT INTO `ProductVariants` (`ProductId`, `SKU`, `VariantName`, `Color`, `RAM`, `Storage`, `Size`, `Price`, `StockQuantity`, `Status`)
SELECT p.`Id`, 'PK-ANKER-65W-BLK', 'Đen · 65W 3 cổng', 'Đen', NULL, NULL, '65W', p.`Price`, p.`StockQuantity`, 'active'
FROM `Products` p WHERE p.`Slug` = 'cu-sac-nhanh-anker-nano-ii-65w-gan-3-cong'
ON DUPLICATE KEY UPDATE `Price` = VALUES(`Price`);

INSERT INTO `ProductVariants` (`ProductId`, `SKU`, `VariantName`, `Color`, `RAM`, `Storage`, `Size`, `Price`, `StockQuantity`, `Status`)
SELECT p.`Id`, 'PK-APP-PRO2-USBC', 'Trắng · USB-C', 'Trắng', NULL, NULL, 'Standard', p.`Price`, p.`StockQuantity`, 'active'
FROM `Products` p WHERE p.`Slug` = 'tai-nghe-apple-airpods-pro-2-usb-c'
ON DUPLICATE KEY UPDATE `Price` = VALUES(`Price`);
