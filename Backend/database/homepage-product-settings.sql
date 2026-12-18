/* SQL Server legacy script. For MySQL, use database/mysql-schema.sql; do not run this file in MySQL. */
/* Run once against shop_dientu after the original schema has been created. */
USE [shop_dientu];
GO

IF COL_LENGTH('dbo.Products', 'IsNew') IS NULL
  ALTER TABLE dbo.Products ADD IsNew bit NOT NULL CONSTRAINT DF_Products_IsNew DEFAULT (0) WITH VALUES;
GO
IF COL_LENGTH('dbo.Products', 'IsFeatured') IS NULL
  ALTER TABLE dbo.Products ADD IsFeatured bit NOT NULL CONSTRAINT DF_Products_IsFeatured DEFAULT (0) WITH VALUES;
GO
IF COL_LENGTH('dbo.Products', 'FeaturedSortOrder') IS NULL
  ALTER TABLE dbo.Products ADD FeaturedSortOrder int NOT NULL CONSTRAINT DF_Products_FeaturedSortOrder DEFAULT (0) WITH VALUES;
GO
IF COL_LENGTH('dbo.Products', 'DiscountPercent') IS NULL
  ALTER TABLE dbo.Products ADD DiscountPercent decimal(5,2) NULL;
GO
IF COL_LENGTH('dbo.Products', 'DiscountStartsAt') IS NULL
  ALTER TABLE dbo.Products ADD DiscountStartsAt datetime2(0) NULL;
GO
IF COL_LENGTH('dbo.Products', 'DiscountEndsAt') IS NULL
  ALTER TABLE dbo.Products ADD DiscountEndsAt datetime2(0) NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Products_DiscountPercent')
  ALTER TABLE dbo.Products WITH CHECK ADD CONSTRAINT CK_Products_DiscountPercent CHECK (DiscountPercent IS NULL OR (DiscountPercent > 0 AND DiscountPercent < 100));
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Products_DiscountWindow')
  ALTER TABLE dbo.Products WITH CHECK ADD CONSTRAINT CK_Products_DiscountWindow CHECK (
    (DiscountPercent IS NULL AND DiscountStartsAt IS NULL AND DiscountEndsAt IS NULL)
    OR (DiscountPercent IS NOT NULL AND DiscountStartsAt IS NOT NULL AND DiscountEndsAt IS NOT NULL AND DiscountEndsAt > DiscountStartsAt)
  );
GO
