-- IFM Shop - Multi-Staff Customer Support Chat Schema (MySQL 8.0+)
-- Supports:
--   1. Customer <-> Staff/Admin live conversations (guest & logged-in customers)
--   2. Multi-staff collaboration (ADMIN, SALES, WAREHOUSE can all view & reply in the same thread)
--   3. Full Admin visibility: who replied to each message (SenderUserId + SenderRole),
--      who is assigned, all participating staff & reply counts, and who resolved the thread.

USE `shop_dientu`;
SET NAMES utf8mb4;

-- 1. SupportConversations: one thread per customer chat session
CREATE TABLE IF NOT EXISTS `SupportConversations` (
  `Id` BIGINT NOT NULL AUTO_INCREMENT,
  `SessionKey` VARCHAR(100) NOT NULL,
  `UserId` INT NULL COMMENT 'FK -> Users.Id (khach hang da dang nhap, NULL neu khach vang lai)',
  `CustomerName` VARCHAR(150) NOT NULL DEFAULT 'Khách hàng',
  `CustomerEmail` VARCHAR(254) NULL,
  `Status` VARCHAR(20) NOT NULL DEFAULT 'open',
  `AssignedStaffId` INT NULL COMMENT 'FK -> Users.Id (nhan vien dang phu trach chinh)',
  `LastRepliedByUserId` INT NULL COMMENT 'FK -> Users.Id (nhan vien phan hoi gan nhat)',
  `ResolvedByUserId` INT NULL COMMENT 'FK -> Users.Id (nhan vien/admin danh dau hoan tat)',
  `ResolvedAt` DATETIME NULL,
  `UnreadByStaff` INT NOT NULL DEFAULT 0,
  `LastMessageAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `CreatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_SupportConversations_SessionKey` (`SessionKey`),
  KEY `IX_SupportConversations_Status_LastMsg` (`Status`, `LastMessageAt`),
  KEY `IX_SupportConversations_UserId` (`UserId`),
  KEY `IX_SupportConversations_AssignedStaffId` (`AssignedStaffId`),
  KEY `IX_SupportConversations_LastRepliedBy` (`LastRepliedByUserId`),
  CONSTRAINT `CK_SupportConversations_Status`
    CHECK (`Status` IN ('open', 'resolved')),
  CONSTRAINT `FK_SupportConversations_Customer`
    FOREIGN KEY (`UserId`) REFERENCES `Users` (`Id`) ON DELETE SET NULL,
  CONSTRAINT `FK_SupportConversations_AssignedStaff`
    FOREIGN KEY (`AssignedStaffId`) REFERENCES `Users` (`Id`) ON DELETE SET NULL,
  CONSTRAINT `FK_SupportConversations_LastRepliedBy`
    FOREIGN KEY (`LastRepliedByUserId`) REFERENCES `Users` (`Id`) ON DELETE SET NULL,
  CONSTRAINT `FK_SupportConversations_ResolvedBy`
    FOREIGN KEY (`ResolvedByUserId`) REFERENCES `Users` (`Id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 2. SupportMessages: every message with exact sender attribution
CREATE TABLE IF NOT EXISTS `SupportMessages` (
  `Id` BIGINT NOT NULL AUTO_INCREMENT,
  `ConversationId` BIGINT NOT NULL,
  `SenderType` VARCHAR(20) NOT NULL COMMENT 'customer | staff | bot',
  `SenderUserId` INT NULL COMMENT 'FK -> Users.Id (luu ID nhan vien/admin hoac khach da dang nhap)',
  `SenderRole` VARCHAR(30) NULL COMMENT 'ADMIN | SALES | WAREHOUSE | CUSTOMER | BOT',
  `SenderName` VARCHAR(150) NULL,
  `Body` VARCHAR(1500) NOT NULL,
  `CreatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`Id`),
  KEY `IX_SupportMessages_ConversationId` (`ConversationId`, `Id`),
  KEY `IX_SupportMessages_SenderUserId` (`SenderUserId`),
  CONSTRAINT `CK_SupportMessages_SenderType`
    CHECK (`SenderType` IN ('customer', 'staff', 'bot')),
  CONSTRAINT `FK_SupportMessages_Conversations`
    FOREIGN KEY (`ConversationId`) REFERENCES `SupportConversations` (`Id`) ON DELETE CASCADE,
  CONSTRAINT `FK_SupportMessages_SenderUser`
    FOREIGN KEY (`SenderUserId`) REFERENCES `Users` (`Id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. SupportConversationParticipants: tracks all staff members collaborating on a conversation
CREATE TABLE IF NOT EXISTS `SupportConversationParticipants` (
  `ConversationId` BIGINT NOT NULL,
  `StaffUserId` INT NOT NULL COMMENT 'FK -> Users.Id (nhan vien/admin tham gia tra loi)',
  `StaffRole` VARCHAR(30) NULL COMMENT 'ADMIN | SALES | WAREHOUSE',
  `ReplyCount` INT NOT NULL DEFAULT 0,
  `LastReadMessageId` BIGINT NULL,
  `JoinedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `LastRepliedAt` DATETIME NULL,
  PRIMARY KEY (`ConversationId`, `StaffUserId`),
  KEY `IX_SupportConvParticipants_StaffUserId` (`StaffUserId`),
  CONSTRAINT `FK_SupportConvParticipants_Conversation`
    FOREIGN KEY (`ConversationId`) REFERENCES `SupportConversations` (`Id`) ON DELETE CASCADE,
  CONSTRAINT `FK_SupportConvParticipants_StaffUser`
    FOREIGN KEY (`StaffUserId`) REFERENCES `Users` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
