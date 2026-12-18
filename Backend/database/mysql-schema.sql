-- IFM Shop MySQL schema converted from SQLshop_dientu.sql. MySQL 8.0.16+ recommended.
CREATE DATABASE IF NOT EXISTS `shop_dientu` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE `shop_dientu`;
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS `Categories` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            Name VARCHAR(120) NOT NULL,
            Slug VARCHAR(160) NOT NULL,
            Description LONGTEXT NULL,
            ImageUrl VARCHAR(500) NULL,
            ParentCategoryId INT NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_Categories_Slug UNIQUE (Slug),

            CONSTRAINT CK_Categories_Status
                CHECK (Status IN ('active', 'inactive')),

            CONSTRAINT FK_Categories_Parent
                FOREIGN KEY (ParentCategoryId)
                REFERENCES Categories(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Products` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            CategoryId INT NULL,
            BrandId INT NOT NULL DEFAULT 1,
            Name VARCHAR(200) NOT NULL,
            Slug VARCHAR(200) NOT NULL,
            Description LONGTEXT NULL,
            Price DECIMAL(18,2) NOT NULL,

            StockQuantity INT NOT NULL
                DEFAULT 0,

            ImageUrl VARCHAR(1000) NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            IsNew TINYINT(1) NOT NULL DEFAULT 0,
            IsFeatured TINYINT(1) NOT NULL DEFAULT 0,
            FeaturedSortOrder INT NOT NULL DEFAULT 0,
            DiscountPercent DECIMAL(5,2) NULL,
            DiscountStartsAt DATETIME NULL,
            DiscountEndsAt DATETIME NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_Products_Slug UNIQUE (Slug),

            CONSTRAINT CK_Products_Price
                CHECK (Price >= 0),

            CONSTRAINT CK_Products_StockQuantity
                CHECK (StockQuantity >= 0),

            CONSTRAINT CK_Products_Status
                CHECK (
                    Status IN (
                        'active',
                        'inactive',
                        'out_of_stock',
                        'draft'
                    )
                ),

            CONSTRAINT FK_Products_Categories
                FOREIGN KEY (CategoryId)
                REFERENCES Categories(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Brands` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            Name VARCHAR(120) NOT NULL,
            Slug VARCHAR(150) NOT NULL,
            LogoUrl VARCHAR(500) NULL,
            Description VARCHAR(500) NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_Brands_Name UNIQUE (Name),
            CONSTRAINT UQ_Brands_Slug UNIQUE (Slug),

            CONSTRAINT CK_Brands_Status
                CHECK (Status IN ('active', 'inactive'))
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Users` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            FullName VARCHAR(150) NOT NULL,
            Email VARCHAR(254) NOT NULL,
            Phone VARCHAR(30) NULL,
            PasswordHash VARCHAR(255) NOT NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            EmailVerifiedAt DATETIME NULL,
            LastLoginAt DATETIME NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_Users_Email UNIQUE (Email),

            CONSTRAINT CK_Users_Status
                CHECK (Status IN ('active', 'inactive', 'locked'))
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Roles` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            Name VARCHAR(60) NOT NULL,
            Code VARCHAR(60) NOT NULL,
            Description VARCHAR(250) NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_Roles_Name UNIQUE (Name),
            CONSTRAINT UQ_Roles_Code UNIQUE (Code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Permissions` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            Name VARCHAR(100) NOT NULL,
            Code VARCHAR(100) NOT NULL,
            Module VARCHAR(60) NOT NULL,
            Description VARCHAR(250) NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_Permissions_Code UNIQUE (Code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `UserRoles` (
            UserId INT NOT NULL,
            RoleId INT NOT NULL,

            AssignedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            AssignedByUserId INT NULL,

            CONSTRAINT PK_UserRoles
                PRIMARY KEY (UserId, RoleId),

            CONSTRAINT FK_UserRoles_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id),

            CONSTRAINT FK_UserRoles_Roles
                FOREIGN KEY (RoleId)
                REFERENCES Roles(Id),

            CONSTRAINT FK_UserRoles_AssignedBy
                FOREIGN KEY (AssignedByUserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `RolePermissions` (
            RoleId INT NOT NULL,
            PermissionId INT NOT NULL,

            GrantedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT PK_RolePermissions
                PRIMARY KEY (RoleId, PermissionId),

            CONSTRAINT FK_RolePermissions_Roles
                FOREIGN KEY (RoleId)
                REFERENCES Roles(Id),

            CONSTRAINT FK_RolePermissions_Permissions
                FOREIGN KEY (PermissionId)
                REFERENCES Permissions(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `RefreshTokens` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            UserId INT NOT NULL,
            TokenHash VARBINARY(64) NOT NULL,
            ExpiresAt DATETIME NOT NULL,
            RevokedAt DATETIME NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            IpAddress VARCHAR(45) NULL,
            UserAgent VARCHAR(500) NULL,

            CONSTRAINT UQ_RefreshTokens_TokenHash UNIQUE (TokenHash),

            CONSTRAINT FK_RefreshTokens_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `PasswordResetTokens` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            UserId INT NOT NULL,
            TokenHash VARBINARY(64) NOT NULL,
            ExpiresAt DATETIME NOT NULL,
            UsedAt DATETIME NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_PasswordResetTokens_TokenHash UNIQUE (TokenHash),

            CONSTRAINT FK_PasswordResetTokens_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Addresses` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            UserId INT NOT NULL,
            RecipientName VARCHAR(150) NOT NULL,
            Phone VARCHAR(30) NOT NULL,
            Province VARCHAR(100) NOT NULL,
            District VARCHAR(100) NULL,
            Ward VARCHAR(100) NULL,
            AddressLine VARCHAR(300) NOT NULL,
            PostalCode VARCHAR(20) NULL,

            Country VARCHAR(80) NOT NULL
                DEFAULT N'Vietnam',

            IsDefault TINYINT(1) NOT NULL
                DEFAULT 0,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT FK_Addresses_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ProductVariants` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            ProductId INT NOT NULL,
            SKU VARCHAR(100) NOT NULL,

            VariantName VARCHAR(150) NOT NULL
                DEFAULT N'Mặc định',

            Color VARCHAR(80) NULL,
            RAM VARCHAR(80) NULL,
            Storage VARCHAR(80) NULL,
            Size VARCHAR(80) NULL,

            Price DECIMAL(18,2) NOT NULL,

            StockQuantity INT NOT NULL
                DEFAULT 0,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_ProductVariants_SKU UNIQUE (SKU),

            CONSTRAINT CK_ProductVariants_Price
                CHECK (Price >= 0),

            CONSTRAINT CK_ProductVariants_Stock
                CHECK (StockQuantity >= 0),

            CONSTRAINT CK_ProductVariants_Status
                CHECK (Status IN ('active', 'inactive', 'out_of_stock')),

            CONSTRAINT FK_ProductVariants_Products
                FOREIGN KEY (ProductId)
                REFERENCES Products(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ProductImages` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            ProductId INT NOT NULL,
            ImageUrl VARCHAR(1000) NOT NULL,
            AltText VARCHAR(250) NULL,

            IsPrimary TINYINT(1) NOT NULL
                DEFAULT 0,

            SortOrder INT NOT NULL
                DEFAULT 0,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT FK_ProductImages_Products
                FOREIGN KEY (ProductId)
                REFERENCES Products(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ProductSpecs` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            ProductId INT NOT NULL,
            SpecGroup VARCHAR(100) NULL,
            SpecName VARCHAR(150) NOT NULL,
            SpecValue VARCHAR(500) NOT NULL,

            SortOrder INT NOT NULL
                DEFAULT 0,

            CONSTRAINT UQ_ProductSpecs_Product_Name
                UNIQUE (ProductId, SpecName),

            CONSTRAINT FK_ProductSpecs_Products
                FOREIGN KEY (ProductId)
                REFERENCES Products(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Banners` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            Title VARCHAR(200) NOT NULL,
            ImageUrl VARCHAR(1000) NOT NULL,
            LinkUrl VARCHAR(1000) NULL,

            Position VARCHAR(40) NOT NULL
                DEFAULT 'home',

            SortOrder INT NOT NULL
                DEFAULT 0,

            StartsAt DATETIME NULL,
            EndsAt DATETIME NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_Banners_Status
                CHECK (Status IN ('active', 'inactive')),

            CONSTRAINT CK_Banners_Dates
                CHECK (
                    EndsAt IS NULL
                    OR StartsAt IS NULL
                    OR EndsAt >= StartsAt
                )
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Carts` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            UserId INT NULL,
            SessionKey VARCHAR(100) NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_Carts_Owner
                CHECK
                (
                    (UserId IS NOT NULL AND SessionKey IS NULL)
                    OR
                    (
                        UserId IS NULL
                        AND NULLIF(LTRIM(RTRIM(SessionKey)), N'') IS NOT NULL
                    )
                ),

            CONSTRAINT CK_Carts_Status
                CHECK (Status IN ('active', 'converted', 'abandoned')),

            CONSTRAINT FK_Carts_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `CartItems` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            CartId BIGINT NOT NULL,
            ProductVariantId INT NOT NULL,
            Quantity INT NOT NULL,

            AddedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_CartItems_Quantity CHECK (Quantity > 0),

            CONSTRAINT UQ_CartItems_Cart_Variant
                UNIQUE (CartId, ProductVariantId),

            CONSTRAINT FK_CartItems_Carts
                FOREIGN KEY (CartId)
                REFERENCES Carts(Id),

            CONSTRAINT FK_CartItems_ProductVariants
                FOREIGN KEY (ProductVariantId)
                REFERENCES ProductVariants(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `WishlistItems` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            UserId INT NOT NULL,
            ProductId INT NOT NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_WishlistItems_User_Product
                UNIQUE (UserId, ProductId),

            CONSTRAINT FK_WishlistItems_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id),

            CONSTRAINT FK_WishlistItems_Products
                FOREIGN KEY (ProductId)
                REFERENCES Products(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ProductComparisons` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            UserId INT NULL,
            SessionKey VARCHAR(100) NULL,
            ProductId INT NOT NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_ProductComparisons_Owner
                CHECK
                (
                    (UserId IS NOT NULL AND SessionKey IS NULL)
                    OR
                    (
                        UserId IS NULL
                        AND NULLIF(LTRIM(RTRIM(SessionKey)), N'') IS NOT NULL
                    )
                ),

            CONSTRAINT FK_ProductComparisons_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id),

            CONSTRAINT FK_ProductComparisons_Products
                FOREIGN KEY (ProductId)
                REFERENCES Products(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ShippingMethods` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            Name VARCHAR(120) NOT NULL,
            Code VARCHAR(40) NOT NULL,
            Description VARCHAR(300) NULL,

            BaseFee DECIMAL(18,2) NOT NULL
                DEFAULT 0,

            FreeShippingThreshold DECIMAL(18,2) NULL,
            EstimatedMinDays INT NULL,
            EstimatedMaxDays INT NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_ShippingMethods_Code UNIQUE (Code),

            CONSTRAINT CK_ShippingMethods_Fee
                CHECK (BaseFee >= 0),

            CONSTRAINT CK_ShippingMethods_FreeThreshold
                CHECK (
                    FreeShippingThreshold IS NULL
                    OR FreeShippingThreshold >= 0
                ),

            CONSTRAINT CK_ShippingMethods_Days
                CHECK
                (
                    (EstimatedMinDays IS NULL OR EstimatedMinDays >= 0)
                    AND
                    (EstimatedMaxDays IS NULL OR EstimatedMaxDays >= 0)
                    AND
                    (
                        EstimatedMinDays IS NULL
                        OR EstimatedMaxDays IS NULL
                        OR EstimatedMaxDays >= EstimatedMinDays
                    )
                ),

            CONSTRAINT CK_ShippingMethods_Status
                CHECK (Status IN ('active', 'inactive'))
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Promotions` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            Code VARCHAR(50) NOT NULL,
            Name VARCHAR(150) NOT NULL,
            Description VARCHAR(500) NULL,

            DiscountType VARCHAR(20) NOT NULL,
            DiscountValue DECIMAL(18,2) NOT NULL,
            MaxDiscountAmount DECIMAL(18,2) NULL,

            MinOrderAmount DECIMAL(18,2) NOT NULL
                DEFAULT 0,

            UsageLimit INT NULL,
            UsagePerUser INT NULL,

            UsedCount INT NOT NULL
                DEFAULT 0,

            StartsAt DATETIME NULL,
            EndsAt DATETIME NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_Promotions_Code UNIQUE (Code),

            CONSTRAINT CK_Promotions_DiscountType
                CHECK (DiscountType IN ('percent', 'fixed')),

            CONSTRAINT CK_Promotions_DiscountValue
                CHECK (
                    DiscountValue > 0
                    AND (DiscountType <> 'percent' OR DiscountValue <= 100)
                ),

            CONSTRAINT CK_Promotions_Amounts
                CHECK
                (
                    MinOrderAmount >= 0
                    AND (MaxDiscountAmount IS NULL OR MaxDiscountAmount >= 0)
                    AND UsedCount >= 0
                    AND (UsageLimit IS NULL OR UsageLimit >= 0)
                    AND (UsagePerUser IS NULL OR UsagePerUser >= 0)
                ),

            CONSTRAINT CK_Promotions_Dates
                CHECK (
                    EndsAt IS NULL
                    OR StartsAt IS NULL
                    OR EndsAt >= StartsAt
                ),

            CONSTRAINT CK_Promotions_Status
                CHECK (Status IN ('active', 'inactive', 'expired'))
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Orders` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            OrderNo VARCHAR(40) NOT NULL,
            UserId INT NULL,
            AddressId INT NULL,
            ShippingMethodId INT NULL,
            PromotionId INT NULL,

            CustomerName VARCHAR(150) NOT NULL,
            CustomerEmail VARCHAR(254) NULL,
            CustomerPhone VARCHAR(30) NOT NULL,

            ShippingAddressLine VARCHAR(300) NOT NULL,
            ShippingWard VARCHAR(100) NULL,
            ShippingDistrict VARCHAR(100) NULL,
            ShippingCity VARCHAR(100) NULL,
            ShippingProvince VARCHAR(100) NOT NULL,
            ShippingPostalCode VARCHAR(20) NULL,

            Subtotal DECIMAL(18,2) NOT NULL,

            DiscountAmount DECIMAL(18,2) NOT NULL
                DEFAULT 0,

            ShippingFee DECIMAL(18,2) NOT NULL
                DEFAULT 0,

            GrandTotal DECIMAL(18,2) NOT NULL,

            Currency CHAR(3) NOT NULL
                DEFAULT 'VND',

            Status VARCHAR(30) NOT NULL
                DEFAULT 'pending',

            PaymentStatus VARCHAR(30) NOT NULL
                DEFAULT 'unpaid',

            CustomerNote VARCHAR(1000) NULL,
            AdminNote VARCHAR(1000) NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_Orders_OrderNo UNIQUE (OrderNo),

            CONSTRAINT CK_Orders_Amounts
                CHECK (
                    Subtotal >= 0
                    AND DiscountAmount >= 0
                    AND ShippingFee >= 0
                    AND GrandTotal >= 0
                ),

            CONSTRAINT CK_Orders_Status
                CHECK (
                    Status IN (
                        'pending',
                        'confirmed',
                        'preparing',
                        'shipping',
                        'delivered',
                        'cancelled',
                        'return_requested',
                        'returned'
                    )
                ),

            CONSTRAINT CK_Orders_PaymentStatus
                CHECK (
                    PaymentStatus IN (
                        'unpaid',
                        'pending',
                        'paid',
                        'failed',
                        'partially_refunded',
                        'refunded'
                    )
                ),

            CONSTRAINT FK_Orders_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id),

            CONSTRAINT FK_Orders_Addresses
                FOREIGN KEY (AddressId)
                REFERENCES Addresses(Id),

            CONSTRAINT FK_Orders_ShippingMethods
                FOREIGN KEY (ShippingMethodId)
                REFERENCES ShippingMethods(Id),

            CONSTRAINT FK_Orders_Promotions
                FOREIGN KEY (PromotionId)
                REFERENCES Promotions(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `OrderItems` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            OrderId BIGINT NOT NULL,
            ProductId INT NOT NULL,
            ProductVariantId INT NOT NULL,

            ProductName VARCHAR(200) NOT NULL,
            SKU VARCHAR(100) NOT NULL,
            VariantDescription VARCHAR(250) NULL,
            ImageUrl VARCHAR(1000) NULL,

            Quantity INT NOT NULL,
            UnitPrice DECIMAL(18,2) NOT NULL,
            LineTotal DECIMAL(18,2) NOT NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_OrderItems_Quantity CHECK (Quantity > 0),

            CONSTRAINT CK_OrderItems_Prices
                CHECK (UnitPrice >= 0 AND LineTotal >= 0),

            CONSTRAINT FK_OrderItems_Orders
                FOREIGN KEY (OrderId)
                REFERENCES Orders(Id),

            CONSTRAINT FK_OrderItems_Products
                FOREIGN KEY (ProductId)
                REFERENCES Products(Id),

            CONSTRAINT FK_OrderItems_ProductVariants
                FOREIGN KEY (ProductVariantId)
                REFERENCES ProductVariants(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `OrderStatusHistory` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            OrderId BIGINT NOT NULL,
            PreviousStatus VARCHAR(30) NULL,
            NewStatus VARCHAR(30) NOT NULL,
            Note VARCHAR(1000) NULL,
            ChangedByUserId INT NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT FK_OrderStatusHistory_Orders
                FOREIGN KEY (OrderId)
                REFERENCES Orders(Id),

            CONSTRAINT FK_OrderStatusHistory_Users
                FOREIGN KEY (ChangedByUserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Payments` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            OrderId BIGINT NOT NULL,
            PaymentMethod VARCHAR(40) NOT NULL,
            Provider VARCHAR(80) NULL,
            Amount DECIMAL(18,2) NOT NULL,

            Currency CHAR(3) NOT NULL
                DEFAULT 'VND',

            Status VARCHAR(30) NOT NULL
                DEFAULT 'pending',

            ProviderTransactionId VARCHAR(150) NULL,
            PaidAt DATETIME NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_Payments_Amount
                CHECK (Amount >= 0),

            CONSTRAINT CK_Payments_Status
                CHECK (
                    Status IN (
                        'pending',
                        'paid',
                        'failed',
                        'cancelled',
                        'refunded',
                        'partially_refunded'
                    )
                ),

            CONSTRAINT FK_Payments_Orders
                FOREIGN KEY (OrderId)
                REFERENCES Orders(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `PaymentTransactions` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            PaymentId BIGINT NOT NULL,
            TransactionType VARCHAR(40) NOT NULL,
            ProviderTransactionId VARCHAR(150) NULL,
            Amount DECIMAL(18,2) NOT NULL,
            Status VARCHAR(30) NOT NULL,
            RequestPayload LONGTEXT NULL,
            ResponsePayload LONGTEXT NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_PaymentTransactions_Amount
                CHECK (Amount >= 0),

            CONSTRAINT FK_PaymentTransactions_Payments
                FOREIGN KEY (PaymentId)
                REFERENCES Payments(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `PromotionUsages` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            PromotionId INT NOT NULL,
            UserId INT NULL,
            OrderId BIGINT NOT NULL,
            DiscountAmount DECIMAL(18,2) NOT NULL,

            UsedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_PromotionUsages_Discount
                CHECK (DiscountAmount >= 0),

            CONSTRAINT UQ_PromotionUsages_Order UNIQUE (OrderId),

            CONSTRAINT FK_PromotionUsages_Promotions
                FOREIGN KEY (PromotionId)
                REFERENCES Promotions(Id),

            CONSTRAINT FK_PromotionUsages_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id),

            CONSTRAINT FK_PromotionUsages_Orders
                FOREIGN KEY (OrderId)
                REFERENCES Orders(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Suppliers` (
            Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            Name VARCHAR(200) NOT NULL,
            Code VARCHAR(50) NULL,
            ContactName VARCHAR(150) NULL,
            Email VARCHAR(254) NULL,
            Phone VARCHAR(30) NULL,
            Address VARCHAR(500) NULL,
            TaxCode VARCHAR(50) NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'active',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_Suppliers_Status
                CHECK (Status IN ('active', 'inactive'))
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `GoodsReceipts` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            ReceiptNo VARCHAR(40) NOT NULL,
            SupplierId INT NOT NULL,
            ReceivedByUserId INT NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'draft',

            TotalCost DECIMAL(18,2) NOT NULL
                DEFAULT 0,

            Notes VARCHAR(1000) NULL,
            ReceivedAt DATETIME NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_GoodsReceipts_ReceiptNo UNIQUE (ReceiptNo),

            CONSTRAINT CK_GoodsReceipts_TotalCost
                CHECK (TotalCost >= 0),

            CONSTRAINT CK_GoodsReceipts_Status
                CHECK (Status IN ('draft', 'posted', 'cancelled')),

            CONSTRAINT FK_GoodsReceipts_Suppliers
                FOREIGN KEY (SupplierId)
                REFERENCES Suppliers(Id),

            CONSTRAINT FK_GoodsReceipts_Users
                FOREIGN KEY (ReceivedByUserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `GoodsReceiptItems` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            GoodsReceiptId BIGINT NOT NULL,
            ProductVariantId INT NOT NULL,
            Quantity INT NOT NULL,
            UnitCost DECIMAL(18,2) NOT NULL,
            LineTotal DECIMAL(18,2) NOT NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_GoodsReceiptItems_Quantity
                CHECK (Quantity > 0),

            CONSTRAINT CK_GoodsReceiptItems_Cost
                CHECK (UnitCost >= 0 AND LineTotal >= 0),

            CONSTRAINT FK_GoodsReceiptItems_GoodsReceipts
                FOREIGN KEY (GoodsReceiptId)
                REFERENCES GoodsReceipts(Id),

            CONSTRAINT FK_GoodsReceiptItems_ProductVariants
                FOREIGN KEY (ProductVariantId)
                REFERENCES ProductVariants(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `InventoryTransactions` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            ProductVariantId INT NOT NULL,
            TransactionType VARCHAR(30) NOT NULL,
            QuantityChange INT NOT NULL,
            ReferenceType VARCHAR(40) NULL,
            ReferenceId BIGINT NULL,
            Note VARCHAR(1000) NULL,
            CreatedByUserId INT NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_InventoryTransactions_Type
                CHECK (
                    TransactionType IN (
                        'receipt',
                        'sale',
                        'return',
                        'adjustment',
                        'reservation',
                        'release',
                        'damage'
                    )
                ),

            CONSTRAINT CK_InventoryTransactions_Quantity
                CHECK (QuantityChange <> 0),

            CONSTRAINT FK_InventoryTransactions_ProductVariants
                FOREIGN KEY (ProductVariantId)
                REFERENCES ProductVariants(Id),

            CONSTRAINT FK_InventoryTransactions_Users
                FOREIGN KEY (CreatedByUserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Stocktakes` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            StocktakeNo VARCHAR(40) NOT NULL,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'draft',

            CreatedByUserId INT NULL,
            CompletedByUserId INT NULL,
            Notes VARCHAR(1000) NULL,

            StartedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CompletedAt DATETIME NULL,

            CONSTRAINT UQ_Stocktakes_StocktakeNo UNIQUE (StocktakeNo),

            CONSTRAINT CK_Stocktakes_Status
                CHECK (
                    Status IN (
                        'draft',
                        'counting',
                        'completed',
                        'cancelled'
                    )
                ),

            CONSTRAINT FK_Stocktakes_CreatedBy
                FOREIGN KEY (CreatedByUserId)
                REFERENCES Users(Id),

            CONSTRAINT FK_Stocktakes_CompletedBy
                FOREIGN KEY (CompletedByUserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `StocktakeItems` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            StocktakeId BIGINT NOT NULL,
            ProductVariantId INT NOT NULL,
            SystemQuantity INT NOT NULL,
            CountedQuantity INT NULL,

            Difference INT GENERATED ALWAYS AS
            (
                CASE
                    WHEN CountedQuantity IS NULL THEN NULL
                    ELSE CountedQuantity - SystemQuantity
                END
            ) STORED,

            Note VARCHAR(500) NULL,

            CONSTRAINT CK_StocktakeItems_SystemQuantity
                CHECK (SystemQuantity >= 0),

            CONSTRAINT CK_StocktakeItems_CountedQuantity
                CHECK (CountedQuantity IS NULL OR CountedQuantity >= 0),

            CONSTRAINT UQ_StocktakeItems_Stocktake_Variant
                UNIQUE (StocktakeId, ProductVariantId),

            CONSTRAINT FK_StocktakeItems_Stocktakes
                FOREIGN KEY (StocktakeId)
                REFERENCES Stocktakes(Id),

            CONSTRAINT FK_StocktakeItems_ProductVariants
                FOREIGN KEY (ProductVariantId)
                REFERENCES ProductVariants(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `Reviews` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            ProductId INT NOT NULL,
            UserId INT NOT NULL,
            OrderItemId BIGINT NULL,
            Rating TINYINT NOT NULL,
            Title VARCHAR(200) NULL,
            Comment LONGTEXT NULL,

            IsVerifiedPurchase TINYINT(1) NOT NULL
                DEFAULT 0,

            Status VARCHAR(20) NOT NULL
                DEFAULT 'pending',

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_Reviews_Rating
                CHECK (Rating BETWEEN 1 AND 5),

            CONSTRAINT CK_Reviews_Status
                CHECK (Status IN ('pending', 'approved', 'rejected')),

            CONSTRAINT FK_Reviews_Products
                FOREIGN KEY (ProductId)
                REFERENCES Products(Id),

            CONSTRAINT FK_Reviews_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id),

            CONSTRAINT FK_Reviews_OrderItems
                FOREIGN KEY (OrderItemId)
                REFERENCES OrderItems(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ReturnRequests` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            ReturnNo VARCHAR(40) NOT NULL,
            OrderId BIGINT NOT NULL,
            UserId INT NULL,

            RequestType VARCHAR(20) NOT NULL,
            Reason VARCHAR(1000) NOT NULL,

            Status VARCHAR(30) NOT NULL
                DEFAULT 'requested',

            ReviewedByUserId INT NULL,
            ReviewedAt DATETIME NULL,
            ResolutionNotes VARCHAR(1000) NULL,

            RequestedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            UpdatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT UQ_ReturnRequests_ReturnNo UNIQUE (ReturnNo),

            CONSTRAINT CK_ReturnRequests_Type
                CHECK (RequestType IN ('return', 'refund', 'exchange')),

            CONSTRAINT CK_ReturnRequests_Status
                CHECK (
                    Status IN (
                        'requested',
                        'approved',
                        'rejected',
                        'processing',
                        'completed',
                        'cancelled'
                    )
                ),

            CONSTRAINT FK_ReturnRequests_Orders
                FOREIGN KEY (OrderId)
                REFERENCES Orders(Id),

            CONSTRAINT FK_ReturnRequests_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id),

            CONSTRAINT FK_ReturnRequests_ReviewedBy
                FOREIGN KEY (ReviewedByUserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ReturnItems` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            ReturnRequestId BIGINT NOT NULL,
            OrderItemId BIGINT NOT NULL,
            Quantity INT NOT NULL,
            Reason VARCHAR(500) NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT CK_ReturnItems_Quantity
                CHECK (Quantity > 0),

            CONSTRAINT FK_ReturnItems_ReturnRequests
                FOREIGN KEY (ReturnRequestId)
                REFERENCES ReturnRequests(Id),

            CONSTRAINT FK_ReturnItems_OrderItems
                FOREIGN KEY (OrderItemId)
                REFERENCES OrderItems(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `AuditLogs` (
            Id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,

            UserId INT NULL,
            Action VARCHAR(100) NOT NULL,
            EntityName VARCHAR(100) NOT NULL,
            EntityId VARCHAR(100) NULL,
            IpAddress VARCHAR(45) NULL,
            UserAgent VARCHAR(500) NULL,
            Details LONGTEXT NULL,

            CreatedAt DATETIME NOT NULL
                DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT FK_AuditLogs_Users
                FOREIGN KEY (UserId)
                REFERENCES Users(Id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Common lookup indexes.
CREATE INDEX IX_Products_CategoryId ON Products(CategoryId);
CREATE INDEX IX_Products_BrandId ON Products(BrandId);
CREATE INDEX IX_ProductVariants_ProductId ON ProductVariants(ProductId);
CREATE INDEX IX_ProductImages_Product_Sort ON ProductImages(ProductId, SortOrder);
CREATE INDEX IX_ProductSpecs_ProductId ON ProductSpecs(ProductId);
CREATE INDEX IX_Orders_User_CreatedAt ON Orders(UserId, CreatedAt);
CREATE INDEX IX_Orders_Status_CreatedAt ON Orders(Status, CreatedAt);
CREATE INDEX IX_OrderItems_OrderId ON OrderItems(OrderId);
CREATE INDEX IX_Payments_OrderId ON Payments(OrderId);
CREATE INDEX IX_InventoryTransactions_Variant_CreatedAt ON InventoryTransactions(ProductVariantId, CreatedAt);
CREATE INDEX IX_Reviews_Product_Status_CreatedAt ON Reviews(ProductId, Status, CreatedAt);
CREATE INDEX IX_PaymentTransactions_PaymentId ON PaymentTransactions(PaymentId, CreatedAt);

CREATE TABLE IF NOT EXISTS `UserAddresses` (
  Id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  UserId INT NOT NULL,
  RecipientName VARCHAR(150) NOT NULL,
  Phone VARCHAR(30) NOT NULL,
  AddressLine VARCHAR(300) NOT NULL,
  Ward VARCHAR(100) NULL,
  District VARCHAR(100) NULL,
  Province VARCHAR(100) NOT NULL,
  IsDefault TINYINT(1) NOT NULL DEFAULT 0,
  CreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UpdatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT FK_UserAddresses_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE,
  INDEX IX_UserAddresses_UserId (UserId, IsDefault, CreatedAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Product-to-brand relationship is added after both tables exist.
ALTER TABLE Products ADD CONSTRAINT FK_Products_Brands FOREIGN KEY (BrandId) REFERENCES Brands(Id);

-- Initial rows required by the shop API. Run once on a new database.
INSERT IGNORE INTO Brands (Name, Slug, Status) VALUES
  ('Chưa xác định', 'chua-xac-dinh', 'active'),
  ('Acer', 'acer', 'active'), ('Apple', 'apple', 'active'), ('ASUS', 'asus', 'active'),
  ('Dell', 'dell', 'active'), ('HP', 'hp', 'active'), ('Lenovo', 'lenovo', 'active'),
  ('Logitech', 'logitech', 'active'), ('MSI', 'msi', 'active'), ('Samsung', 'samsung', 'active'),
  ('Sony', 'sony', 'active'), ('Xiaomi', 'xiaomi', 'active'), ('Canon', 'canon', 'active'),
  ('JBL', 'jbl', 'active'), ('LG', 'lg', 'active'), ('Anker', 'anker', 'active');

INSERT IGNORE INTO Roles (Name, Code, Description) VALUES
  ('Quản trị viên', 'ADMIN', 'Toàn quyền quản trị hệ thống'),
  ('Khách hàng', 'CUSTOMER', 'Mua hàng và quản lý tài khoản cá nhân'),
  ('Nhân viên bán hàng', 'SALES', 'Xử lý đơn hàng và hỗ trợ khách hàng'),
  ('Nhân viên kho', 'WAREHOUSE', 'Quản lý nhập xuất và kiểm kê hàng hóa');

INSERT IGNORE INTO ShippingMethods (Name, Code, BaseFee, FreeShippingThreshold, EstimatedMinDays, EstimatedMaxDays, Status)
VALUES ('Giao hàng tiêu chuẩn', 'STANDARD', 30000, 500000, 2, 5, 'active'),
       ('Thanh toán khi nhận hàng', 'COD', 30000, 500000, 2, 5, 'active');
