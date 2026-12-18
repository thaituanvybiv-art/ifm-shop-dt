/* SQL Server legacy script. For MySQL, use database/mysql-schema.sql; do not run this file in MySQL. */
/* Customer profile fields already live in dbo.Users. This adds a reusable address book. */
IF OBJECT_ID(N'dbo.UserAddresses', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.UserAddresses (
    Id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_UserAddresses PRIMARY KEY,
    UserId int NOT NULL,
    RecipientName nvarchar(150) NOT NULL,
    Phone nvarchar(30) NOT NULL,
    AddressLine nvarchar(300) NOT NULL,
    Ward nvarchar(100) NULL,
    District nvarchar(100) NULL,
    Province nvarchar(100) NOT NULL,
    IsDefault bit NOT NULL CONSTRAINT DF_UserAddresses_IsDefault DEFAULT (0),
    CreatedAt datetime2(7) NOT NULL CONSTRAINT DF_UserAddresses_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt datetime2(7) NOT NULL CONSTRAINT DF_UserAddresses_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT FK_UserAddresses_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE
  );
  CREATE INDEX IX_UserAddresses_UserId ON dbo.UserAddresses(UserId, IsDefault DESC, CreatedAt DESC);
  CREATE UNIQUE INDEX UX_UserAddresses_OneDefaultPerUser ON dbo.UserAddresses(UserId) WHERE IsDefault = 1;
END;

SELECT OBJECT_ID(N'dbo.UserAddresses', N'U') AS UserAddressesTableReady;
