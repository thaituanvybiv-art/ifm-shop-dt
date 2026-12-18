/* SQL Server legacy script. For MySQL, use database/mysql-schema.sql; do not run this file in MySQL. */
/* Normalize legacy staff role codes, then add any missing staff roles. Safe to run repeatedly. */
UPDATE currentRole
SET Code = seed.Code,
    Description = seed.Description
FROM dbo.Roles AS currentRole
INNER JOIN (VALUES
  (N'Nhân viên bán hàng', 'SALES', N'Quản lý đơn hàng, khách hàng và yêu cầu đổi trả.'),
  (N'Nhân viên kho', 'WAREHOUSE', N'Quản lý tồn kho, nhập hàng, kiểm kê và bàn giao.')
) AS seed(Name, Code, Description) ON seed.Name = currentRole.Name
WHERE currentRole.Code <> seed.Code
  AND NOT EXISTS (
    SELECT 1 FROM dbo.Roles AS codeOwner
    WHERE codeOwner.Code = seed.Code AND codeOwner.Id <> currentRole.Id
  );

INSERT INTO dbo.Roles (Name, Code, Description, CreatedAt)
SELECT seed.Name, seed.Code, seed.Description, SYSUTCDATETIME()
FROM (VALUES
  (N'Nhân viên bán hàng', 'SALES', N'Quản lý đơn hàng, khách hàng và yêu cầu đổi trả.'),
  (N'Nhân viên kho', 'WAREHOUSE', N'Quản lý tồn kho, nhập hàng, kiểm kê và bàn giao.')
) AS seed(Name, Code, Description)
WHERE NOT EXISTS (
  SELECT 1 FROM dbo.Roles AS existing
  WHERE existing.Code = seed.Code OR existing.Name = seed.Name
);

SELECT Id, Name, Code
FROM dbo.Roles
WHERE Code IN ('SALES', 'WAREHOUSE')
ORDER BY Code;
