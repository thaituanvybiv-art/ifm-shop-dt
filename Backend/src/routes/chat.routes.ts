import { Router } from "express";
import type { Request } from "express";
import sql, { pool } from "../config/database";
import { optionalAuth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/admin.middleware";
import { HttpError } from "../services/product.service";

const router = Router();

let tablesReadyPromise: Promise<void> | null = null;

async function ensureColumn(table: string, column: string, definition: string): Promise<void> {
  const existing = await pool
    .request()
    .input("table", sql.VarChar(64), table)
    .input("column", sql.VarChar(64), column)
    .query(`
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @table AND COLUMN_NAME = @column
    `);
  if (existing.recordset.length === 0) {
    await pool.request().query(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  }
}

function ensureChatTables(): Promise<void> {
  if (!tablesReadyPromise) {
    tablesReadyPromise = (async () => {
      await pool.request().query(`
        CREATE TABLE IF NOT EXISTS SupportConversations (
          Id BIGINT NOT NULL AUTO_INCREMENT,
          SessionKey VARCHAR(100) NOT NULL,
          UserId INT DEFAULT NULL,
          CustomerName VARCHAR(150) NOT NULL DEFAULT 'Khách hàng',
          CustomerEmail VARCHAR(254) DEFAULT NULL,
          Status VARCHAR(20) NOT NULL DEFAULT 'open',
          AssignedStaffId INT DEFAULT NULL,
          LastRepliedByUserId INT DEFAULT NULL,
          ResolvedByUserId INT DEFAULT NULL,
          ResolvedAt DATETIME DEFAULT NULL,
          UnreadByStaff INT NOT NULL DEFAULT 0,
          LastMessageAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (Id),
          UNIQUE KEY UQ_SupportConversations_SessionKey (SessionKey),
          KEY IX_SupportConversations_LastMessageAt (LastMessageAt),
          KEY IX_SupportConversations_AssignedStaffId (AssignedStaffId),
          KEY IX_SupportConversations_LastRepliedBy (LastRepliedByUserId)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
      `);
      await pool.request().query(`
        CREATE TABLE IF NOT EXISTS SupportMessages (
          Id BIGINT NOT NULL AUTO_INCREMENT,
          ConversationId BIGINT NOT NULL,
          SenderType VARCHAR(20) NOT NULL,
          SenderUserId INT DEFAULT NULL,
          SenderRole VARCHAR(30) DEFAULT NULL,
          SenderName VARCHAR(150) DEFAULT NULL,
          Body VARCHAR(1500) NOT NULL,
          CreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (Id),
          KEY IX_SupportMessages_ConversationId (ConversationId, Id),
          KEY IX_SupportMessages_SenderUserId (SenderUserId),
          CONSTRAINT FK_SupportMessages_Conversations FOREIGN KEY (ConversationId)
            REFERENCES SupportConversations (Id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
      `);
      await pool.request().query(`
        CREATE TABLE IF NOT EXISTS SupportConversationParticipants (
          ConversationId BIGINT NOT NULL,
          StaffUserId INT NOT NULL,
          StaffRole VARCHAR(30) DEFAULT NULL,
          ReplyCount INT NOT NULL DEFAULT 0,
          LastReadMessageId BIGINT DEFAULT NULL,
          JoinedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          LastRepliedAt DATETIME DEFAULT NULL,
          PRIMARY KEY (ConversationId, StaffUserId),
          KEY IX_SupportConvParticipants_StaffUserId (StaffUserId),
          CONSTRAINT FK_SupportConvParticipants_Conversation FOREIGN KEY (ConversationId)
            REFERENCES SupportConversations (Id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
      `);

      // Idempotent column upgrades for older installations
      await ensureColumn("SupportConversations", "AssignedStaffId", "AssignedStaffId INT NULL AFTER Status");
      await ensureColumn("SupportConversations", "LastRepliedByUserId", "LastRepliedByUserId INT NULL AFTER AssignedStaffId");
      await ensureColumn("SupportConversations", "ResolvedByUserId", "ResolvedByUserId INT NULL AFTER LastRepliedByUserId");
      await ensureColumn("SupportConversations", "ResolvedAt", "ResolvedAt DATETIME NULL AFTER ResolvedByUserId");
      await ensureColumn("SupportMessages", "SenderUserId", "SenderUserId INT NULL AFTER SenderType");
      await ensureColumn("SupportMessages", "SenderRole", "SenderRole VARCHAR(30) NULL AFTER SenderUserId");
    })().catch((err) => {
      tablesReadyPromise = null;
      throw err;
    });
  }
  return tablesReadyPromise;
}

function getSessionKey(req: Request): string {
  // Every logged-in customer gets their own isolated conversation per account
  if (req.auth?.userId) return `user-${req.auth.userId}`;
  const raw = req.header("x-chat-session")?.trim() ?? "";
  if (/^[a-zA-Z0-9_-]{12,100}$/.test(raw)) return raw;
  throw new HttpError(400, "Thiếu mã phiên chat hợp lệ.");
}

function resolvePrimaryStaffRole(roles: string[] | undefined): string {
  const set = new Set((roles ?? []).map((r) => r.toUpperCase()));
  if (set.has("ADMIN")) return "ADMIN";
  if (set.has("SALES")) return "SALES";
  if (set.has("WAREHOUSE")) return "WAREHOUSE";
  return "STAFF";
}

async function resolveCustomerIdentity(req: Request): Promise<{ userId: number | null; name: string; email: string | null }> {
  if (!req.auth?.userId) {
    return { userId: null, name: "Khách vãng lai", email: null };
  }
  const userRes = await pool
    .request()
    .input("id", sql.Int, req.auth.userId)
    .query("SELECT FullName AS full_name, Email AS email FROM dbo.Users WHERE Id = @id");
  const row = userRes.recordset[0];
  return {
    userId: req.auth.userId,
    name: String(row?.full_name || req.auth.email || "Khách hàng").slice(0, 150),
    email: row?.email ? String(row.email) : req.auth.email,
  };
}

interface ParticipantRow {
  conversation_id: number;
  user_id: number;
  full_name: string;
  email: string | null;
  role: string | null;
  reply_count: number;
  last_replied_at: string | null;
}

async function fetchParticipantsByConversation(conversationId?: number): Promise<Map<number, ParticipantRow[]>> {
  const reqObj = pool.request();
  let whereClause = "";
  if (conversationId) {
    reqObj.input("convId", sql.BigInt, conversationId);
    whereClause = "WHERE p.ConversationId = @convId";
  }
  const res = await reqObj.query(`
    SELECT p.ConversationId AS conversation_id,
           p.StaffUserId AS user_id,
           COALESCE(u.FullName, u.Email, 'Nhân viên') AS full_name,
           u.Email AS email,
           p.StaffRole AS role,
           p.ReplyCount AS reply_count,
           p.LastRepliedAt AS last_replied_at
    FROM SupportConversationParticipants p
    LEFT JOIN dbo.Users u ON u.Id = p.StaffUserId
    ${whereClause}
    ORDER BY p.LastRepliedAt DESC, p.JoinedAt ASC
  `);
  const map = new Map<number, ParticipantRow[]>();
  for (const row of res.recordset as ParticipantRow[]) {
    const cid = Number(row.conversation_id);
    const list = map.get(cid) ?? [];
    list.push({
      ...row,
      conversation_id: cid,
      user_id: Number(row.user_id),
      reply_count: Number(row.reply_count ?? 0),
    });
    map.set(cid, list);
  }
  return map;
}

async function fetchConversationMessages(conversationId: number) {
  const msgsRes = await pool
    .request()
    .input("convId", sql.BigInt, conversationId)
    .query(`
      SELECT m.Id AS id,
             m.SenderType AS sender_type,
             m.SenderUserId AS sender_user_id,
             m.SenderRole AS sender_role,
             COALESCE(m.SenderName, u.FullName, 'IFM Shop') AS sender_name,
             m.Body AS body,
             m.CreatedAt AS created_at
      FROM SupportMessages m
      LEFT JOIN dbo.Users u ON u.Id = m.SenderUserId
      WHERE m.ConversationId = @convId
      ORDER BY m.Id ASC
    `);
  return msgsRes.recordset;
}

// Customer: fetch current conversation & messages
router.get("/session", optionalAuth, async (req, res, next) => {
  try {
    await ensureChatTables();
    const sessionKey = getSessionKey(req);
    const convRes = await pool
      .request()
      .input("sessionKey", sql.VarChar(100), sessionKey)
      .query(`
        SELECT Id AS id, SessionKey AS session_key, CustomerName AS customer_name,
               CustomerEmail AS customer_email, Status AS status, LastMessageAt AS last_message_at
        FROM SupportConversations
        WHERE SessionKey = @sessionKey ${req.auth?.userId ? "" : "AND UserId IS NULL"}
      `);
    const conv = convRes.recordset[0];
    if (!conv) {
      res.json({ success: true, data: { conversation: null, messages: [] } });
      return;
    }
    const messages = await fetchConversationMessages(Number(conv.id));
    res.json({ success: true, data: { conversation: conv, messages } });
  } catch (error) {
    next(error);
  }
});

// Customer: send message (with automatic IFM Shop intro + reply notice on first message)
router.post("/messages", optionalAuth, async (req, res, next) => {
  try {
    await ensureChatTables();
    const sessionKey = getSessionKey(req);
    const body = typeof req.body?.body === "string" ? req.body.body.trim().slice(0, 1500) : "";
    if (!body) throw new HttpError(400, "Vui lòng nhập nội dung tin nhắn.");

    const identity = await resolveCustomerIdentity(req);

    const existingRes = await pool
      .request()
      .input("sessionKey", sql.VarChar(100), sessionKey)
      .query("SELECT Id AS id FROM SupportConversations WHERE SessionKey = @sessionKey");

    let convId = Number(existingRes.recordset[0]?.id ?? 0);
    const isFirstMessage = convId === 0;

    if (isFirstMessage) {
      const inserted = await pool
        .request()
        .input("sessionKey", sql.VarChar(100), sessionKey)
        .input("userId", sql.Int, identity.userId)
        .input("name", sql.NVarChar(150), identity.name)
        .input("email", sql.NVarChar(254), identity.email)
        .query(`
          INSERT INTO SupportConversations (SessionKey, UserId, CustomerName, CustomerEmail, Status, UnreadByStaff, LastMessageAt, CreatedAt)
          OUTPUT INSERTED.Id AS id
          VALUES (@sessionKey, @userId, @name, @email, 'open', 1, SYSUTCDATETIME(), SYSUTCDATETIME())
        `);
      convId = Number(inserted.recordset[0].id);
    } else {
      await pool
        .request()
        .input("id", sql.BigInt, convId)
        .input("userId", sql.Int, identity.userId)
        .input("name", sql.NVarChar(150), identity.name)
        .input("email", sql.NVarChar(254), identity.email)
        .query(`
          UPDATE SupportConversations
          SET Status = 'open',
              UnreadByStaff = UnreadByStaff + 1,
              LastMessageAt = SYSUTCDATETIME(),
              UserId = COALESCE(@userId, UserId),
              CustomerName = CASE WHEN @userId IS NOT NULL THEN @name ELSE CustomerName END,
              CustomerEmail = COALESCE(@email, CustomerEmail)
          WHERE Id = @id
        `);
    }

    await pool
      .request()
      .input("convId", sql.BigInt, convId)
      .input("senderUserId", sql.Int, identity.userId)
      .input("senderName", sql.NVarChar(150), identity.name)
      .input("body", sql.NVarChar(1500), body)
      .query(`
        INSERT INTO SupportMessages (ConversationId, SenderType, SenderUserId, SenderRole, SenderName, Body, CreatedAt)
        VALUES (@convId, 'customer', @senderUserId, 'CUSTOMER', @senderName, @body, SYSUTCDATETIME())
      `);

    if (isFirstMessage) {
      await pool
        .request()
        .input("convId", sql.BigInt, convId)
        .input(
          "intro",
          sql.NVarChar(1500),
          "Cảm ơn bạn đã liên hệ IFM Shop! Chúng tôi chuyên cung cấp điện thoại chính hãng (iPhone, Samsung, Xiaomi, OPPO, realme, vivo...) với giá minh bạch, bảo hành rõ ràng và giao hàng toàn quốc.",
        )
        .query(`
          INSERT INTO SupportMessages (ConversationId, SenderType, SenderUserId, SenderRole, SenderName, Body, CreatedAt)
          VALUES (@convId, 'bot', NULL, 'BOT', N'IFM Shop', @intro, SYSUTCDATETIME())
        `);
      await pool
        .request()
        .input("convId", sql.BigInt, convId)
        .input(
          "notice",
          sql.NVarChar(1500),
          "Nhân viên tư vấn của IFM Shop sẽ phản hồi bạn vào thời gian sớm nhất!",
        )
        .query(`
          INSERT INTO SupportMessages (ConversationId, SenderType, SenderUserId, SenderRole, SenderName, Body, CreatedAt)
          VALUES (@convId, 'bot', NULL, 'BOT', N'IFM Shop', @notice, SYSUTCDATETIME())
        `);
    }

    const messages = await fetchConversationMessages(convId);
    res.status(201).json({ success: true, data: { conversation_id: convId, messages } });
  } catch (error) {
    next(error);
  }
});

// Admin & Staff: list all conversations with staff attribution & participants
router.get("/admin/conversations", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (_req, res, next) => {
  try {
    await ensureChatTables();
    const [result, participantsMap] = await Promise.all([
      pool.request().query(`
        SELECT c.Id AS id,
               c.SessionKey AS session_key,
               c.UserId AS user_id,
               c.CustomerName AS customer_name,
               c.CustomerEmail AS customer_email,
               c.Status AS status,
               c.AssignedStaffId AS assigned_staff_id,
               au.FullName AS assigned_staff_name,
               c.LastRepliedByUserId AS last_replied_by_user_id,
               lu.FullName AS last_replied_by_name,
               c.ResolvedByUserId AS resolved_by_user_id,
               ru.FullName AS resolved_by_name,
               c.ResolvedAt AS resolved_at,
               c.UnreadByStaff AS unread_count,
               c.LastMessageAt AS last_message_at,
               c.CreatedAt AS created_at,
               (SELECT m.Body FROM SupportMessages m WHERE m.ConversationId = c.Id ORDER BY m.Id DESC LIMIT 1) AS last_message,
               (SELECT COUNT(*) FROM SupportMessages m WHERE m.ConversationId = c.Id) AS message_count
        FROM SupportConversations c
        LEFT JOIN dbo.Users au ON au.Id = c.AssignedStaffId
        LEFT JOIN dbo.Users lu ON lu.Id = c.LastRepliedByUserId
        LEFT JOIN dbo.Users ru ON ru.Id = c.ResolvedByUserId
        ORDER BY c.UnreadByStaff DESC, c.LastMessageAt DESC
      `),
      fetchParticipantsByConversation(),
    ]);

    const conversations = result.recordset.map((row) => ({
      ...row,
      id: Number(row.id),
      unread_count: Number(row.unread_count ?? 0),
      message_count: Number(row.message_count ?? 0),
      participants: participantsMap.get(Number(row.id)) ?? [],
    }));

    res.json({ success: true, data: conversations });
  } catch (error) {
    next(error);
  }
});

// Admin & Staff: open a conversation (marks unread = 0)
router.get("/admin/conversations/:id/messages", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (req, res, next) => {
  try {
    await ensureChatTables();
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã hội thoại không hợp lệ.");

    const convRes = await pool
      .request()
      .input("id", sql.BigInt, id)
      .query(`
        SELECT c.Id AS id,
               c.SessionKey AS session_key,
               c.UserId AS user_id,
               c.CustomerName AS customer_name,
               c.CustomerEmail AS customer_email,
               c.Status AS status,
               c.AssignedStaffId AS assigned_staff_id,
               au.FullName AS assigned_staff_name,
               c.LastRepliedByUserId AS last_replied_by_user_id,
               lu.FullName AS last_replied_by_name,
               c.ResolvedByUserId AS resolved_by_user_id,
               ru.FullName AS resolved_by_name,
               c.ResolvedAt AS resolved_at,
               c.UnreadByStaff AS unread_count,
               c.LastMessageAt AS last_message_at
        FROM SupportConversations c
        LEFT JOIN dbo.Users au ON au.Id = c.AssignedStaffId
        LEFT JOIN dbo.Users lu ON lu.Id = c.LastRepliedByUserId
        LEFT JOIN dbo.Users ru ON ru.Id = c.ResolvedByUserId
        WHERE c.Id = @id
      `);
    const conv = convRes.recordset[0];
    if (!conv) throw new HttpError(404, "Không tìm thấy hội thoại.");

    await pool
      .request()
      .input("id", sql.BigInt, id)
      .query("UPDATE SupportConversations SET UnreadByStaff = 0 WHERE Id = @id");

    const [messages, participantsMap] = await Promise.all([
      fetchConversationMessages(id),
      fetchParticipantsByConversation(id),
    ]);

    res.json({
      success: true,
      data: {
        conversation: {
          ...conv,
          id: Number(conv.id),
          unread_count: 0,
          participants: participantsMap.get(id) ?? [],
        },
        messages,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Admin & Staff: reply to customer (multi-staff collaboration + attribution)
router.post("/admin/conversations/:id/reply", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (req, res, next) => {
  try {
    await ensureChatTables();
    const id = Number(req.params.id);
    const body = typeof req.body?.body === "string" ? req.body.body.trim().slice(0, 1500) : "";
    if (!Number.isSafeInteger(id) || id <= 0 || !body) {
      throw new HttpError(400, "Nội dung phản hồi không hợp lệ.");
    }

    const convRes = await pool
      .request()
      .input("id", sql.BigInt, id)
      .query("SELECT Id FROM SupportConversations WHERE Id = @id");
    if (!convRes.recordset[0]) throw new HttpError(404, "Không tìm thấy hội thoại.");

    const staffUserId = req.auth!.userId;
    const staffRole = resolvePrimaryStaffRole(req.auth?.roles);

    const staffRes = await pool
      .request()
      .input("userId", sql.Int, staffUserId)
      .query("SELECT FullName AS full_name FROM dbo.Users WHERE Id = @userId");
    const staffName = String(staffRes.recordset[0]?.full_name || "Nhân viên IFM Shop").slice(0, 150);

    await pool
      .request()
      .input("convId", sql.BigInt, id)
      .input("senderUserId", sql.Int, staffUserId)
      .input("senderRole", sql.VarChar(30), staffRole)
      .input("senderName", sql.NVarChar(150), staffName)
      .input("body", sql.NVarChar(1500), body)
      .query(`
        INSERT INTO SupportMessages (ConversationId, SenderType, SenderUserId, SenderRole, SenderName, Body, CreatedAt)
        VALUES (@convId, 'staff', @senderUserId, @senderRole, @senderName, @body, SYSUTCDATETIME())
      `);

    await pool
      .request()
      .input("id", sql.BigInt, id)
      .input("staffUserId", sql.Int, staffUserId)
      .query(`
        UPDATE SupportConversations
        SET UnreadByStaff = 0,
            LastMessageAt = SYSUTCDATETIME(),
            Status = 'open',
            AssignedStaffId = COALESCE(AssignedStaffId, @staffUserId),
            LastRepliedByUserId = @staffUserId
        WHERE Id = @id
      `);

    await pool
      .request()
      .input("convId", sql.BigInt, id)
      .input("staffUserId", sql.Int, staffUserId)
      .input("staffRole", sql.VarChar(30), staffRole)
      .query(`
        INSERT INTO SupportConversationParticipants (ConversationId, StaffUserId, StaffRole, ReplyCount, JoinedAt, LastRepliedAt)
        VALUES (@convId, @staffUserId, @staffRole, 1, SYSUTCDATETIME(), SYSUTCDATETIME())
        ON DUPLICATE KEY UPDATE
          StaffRole = VALUES(StaffRole),
          ReplyCount = ReplyCount + 1,
          LastRepliedAt = SYSUTCDATETIME()
      `);

    const [messages, participantsMap] = await Promise.all([
      fetchConversationMessages(id),
      fetchParticipantsByConversation(id),
    ]);

    res.status(201).json({
      success: true,
      data: {
        messages,
        participants: participantsMap.get(id) ?? [],
      },
    });
  } catch (error) {
    next(error);
  }
});

// Admin & Staff: claim/assign primary staff member for a conversation
router.patch("/admin/conversations/:id/assign", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (req, res, next) => {
  try {
    await ensureChatTables();
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã hội thoại không hợp lệ.");

    const staffUserId = req.auth!.userId;
    const staffRole = resolvePrimaryStaffRole(req.auth?.roles);

    await pool
      .request()
      .input("id", sql.BigInt, id)
      .input("staffUserId", sql.Int, staffUserId)
      .query("UPDATE SupportConversations SET AssignedStaffId = @staffUserId WHERE Id = @id");

    await pool
      .request()
      .input("convId", sql.BigInt, id)
      .input("staffUserId", sql.Int, staffUserId)
      .input("staffRole", sql.VarChar(30), staffRole)
      .query(`
        INSERT INTO SupportConversationParticipants (ConversationId, StaffUserId, StaffRole, ReplyCount, JoinedAt)
        VALUES (@convId, @staffUserId, @staffRole, 0, SYSUTCDATETIME())
        ON DUPLICATE KEY UPDATE StaffRole = VALUES(StaffRole)
      `);

    const [staffRes, participantsMap] = await Promise.all([
      pool
        .request()
        .input("userId", sql.Int, staffUserId)
        .query("SELECT FullName AS full_name FROM dbo.Users WHERE Id = @userId"),
      fetchParticipantsByConversation(id),
    ]);

    res.json({
      success: true,
      data: {
        id,
        assigned_staff_id: staffUserId,
        assigned_staff_name: String(staffRes.recordset[0]?.full_name || "Nhân viên IFM Shop"),
        participants: participantsMap.get(id) ?? [],
      },
    });
  } catch (error) {
    next(error);
  }
});

// Admin & Staff: mark conversation resolved / reopen
router.patch("/admin/conversations/:id/status", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (req, res, next) => {
  try {
    await ensureChatTables();
    const id = Number(req.params.id);
    const status = String(req.body?.status ?? "");
    if (!Number.isSafeInteger(id) || id <= 0 || !["open", "resolved"].includes(status)) {
      throw new HttpError(400, "Trạng thái hội thoại không hợp lệ.");
    }

    if (status === "resolved") {
      await pool
        .request()
        .input("id", sql.BigInt, id)
        .input("staffUserId", sql.Int, req.auth!.userId)
        .query(`
          UPDATE SupportConversations
          SET Status = 'resolved', ResolvedByUserId = @staffUserId, ResolvedAt = SYSUTCDATETIME()
          WHERE Id = @id
        `);
    } else {
      await pool
        .request()
        .input("id", sql.BigInt, id)
        .query(`
          UPDATE SupportConversations
          SET Status = 'open', ResolvedByUserId = NULL, ResolvedAt = NULL
          WHERE Id = @id
        `);
    }

    res.json({ success: true, data: { id, status } });
  } catch (error) {
    next(error);
  }
});

export default router;
