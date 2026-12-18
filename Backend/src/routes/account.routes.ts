import { Router } from "express";
import sql from "../config/database";
import { pool } from "../config/database";
import { requireAuth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/admin.middleware";
import { HttpError } from "../services/product.service";

const router = Router();
router.use(requireAuth, requireRoles("CUSTOMER"));

function addressInput(body: any) {
  const recipientName = typeof body?.recipient_name === "string" ? body.recipient_name.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const addressLine = typeof body?.address_line === "string" ? body.address_line.trim() : "";
  const province = typeof body?.province === "string" ? body.province.trim() : "";
  const district = typeof body?.district === "string" ? body.district.trim() : "";
  const ward = typeof body?.ward === "string" ? body.ward.trim() : "";
  if (recipientName.length < 2 || recipientName.length > 150) throw new HttpError(400, "Tên người nhận phải từ 2 đến 150 ký tự.");
  if (!/^[+\d][\d\s()-]{6,29}$/.test(phone)) throw new HttpError(400, "Số điện thoại không hợp lệ.");
  if (!addressLine || addressLine.length > 300 || !province || province.length > 100 || district.length > 100 || ward.length > 100) throw new HttpError(400, "Vui lòng nhập địa chỉ cụ thể và tỉnh/thành hợp lệ.");
  return { recipientName, phone, addressLine, province, district, ward, isDefault: Boolean(body?.is_default) };
}

router.get("/addresses", async (req, res, next) => {
  try {
    const result = await pool.request().input("userId", sql.Int, req.auth!.userId).query("SELECT Id AS id,RecipientName AS recipient_name,Phone AS phone,AddressLine AS address_line,Ward AS ward,District AS district,Province AS province,IsDefault AS is_default,CreatedAt AS created_at FROM dbo.UserAddresses WHERE UserId=@userId ORDER BY IsDefault DESC,CreatedAt DESC,Id DESC");
    res.json({ success: true, data: result.recordset });
  } catch (error) { next(error); }
});

router.post("/addresses", async (req, res, next) => {
  const transaction = new sql.Transaction(pool);
  try {
    const address = addressInput(req.body);
    await transaction.begin();
    const count = await new sql.Request(transaction).input("userId", sql.Int, req.auth!.userId).query("SELECT COUNT(*) AS total FROM dbo.UserAddresses WHERE UserId=@userId");
    const isDefault = address.isDefault || Number(count.recordset[0]?.total) === 0;
    if (isDefault) await new sql.Request(transaction).input("userId", sql.Int, req.auth!.userId).query("UPDATE dbo.UserAddresses SET IsDefault=0,UpdatedAt=SYSUTCDATETIME() WHERE UserId=@userId");
    const result = await new sql.Request(transaction).input("userId", sql.Int, req.auth!.userId).input("recipientName", sql.NVarChar(150), address.recipientName).input("phone", sql.NVarChar(30), address.phone).input("addressLine", sql.NVarChar(300), address.addressLine).input("ward", sql.NVarChar(100), address.ward || null).input("district", sql.NVarChar(100), address.district || null).input("province", sql.NVarChar(100), address.province).input("isDefault", sql.Bit, isDefault).query("INSERT INTO dbo.UserAddresses(UserId,RecipientName,Phone,AddressLine,Ward,District,Province,IsDefault,CreatedAt,UpdatedAt) OUTPUT INSERTED.Id AS id,INSERTED.RecipientName AS recipient_name,INSERTED.Phone AS phone,INSERTED.AddressLine AS address_line,INSERTED.Ward AS ward,INSERTED.District AS district,INSERTED.Province AS province,INSERTED.IsDefault AS is_default VALUES(@userId,@recipientName,@phone,@addressLine,@ward,@district,@province,@isDefault,SYSUTCDATETIME(),SYSUTCDATETIME())");
    await transaction.commit();
    res.status(201).json({ success: true, data: result.recordset[0] });
  } catch (error) { try { await transaction.rollback(); } catch { /* transaction may already be closed */ } next(error); }
});

router.patch("/addresses/:id", async (req, res, next) => {
  const transaction = new sql.Transaction(pool);
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã địa chỉ không hợp lệ.");
    const address = addressInput(req.body);
    await transaction.begin();
    if (address.isDefault) await new sql.Request(transaction).input("userId", sql.Int, req.auth!.userId).query("UPDATE dbo.UserAddresses SET IsDefault=0,UpdatedAt=SYSUTCDATETIME() WHERE UserId=@userId");
    const result = await new sql.Request(transaction).input("id", sql.Int, id).input("userId", sql.Int, req.auth!.userId).input("recipientName", sql.NVarChar(150), address.recipientName).input("phone", sql.NVarChar(30), address.phone).input("addressLine", sql.NVarChar(300), address.addressLine).input("ward", sql.NVarChar(100), address.ward || null).input("district", sql.NVarChar(100), address.district || null).input("province", sql.NVarChar(100), address.province).input("isDefault", sql.Bit, address.isDefault).query("UPDATE dbo.UserAddresses SET RecipientName=@recipientName,Phone=@phone,AddressLine=@addressLine,Ward=@ward,District=@district,Province=@province,IsDefault=@isDefault,UpdatedAt=SYSUTCDATETIME() OUTPUT INSERTED.Id AS id,INSERTED.RecipientName AS recipient_name,INSERTED.Phone AS phone,INSERTED.AddressLine AS address_line,INSERTED.Ward AS ward,INSERTED.District AS district,INSERTED.Province AS province,INSERTED.IsDefault AS is_default WHERE Id=@id AND UserId=@userId");
    if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy địa chỉ của bạn.");
    if (!address.isDefault) {
      const defaultAddress = await new sql.Request(transaction).input("userId", sql.Int, req.auth!.userId).query("SELECT TOP (1) Id FROM dbo.UserAddresses WHERE UserId=@userId AND IsDefault=1");
      if (!defaultAddress.recordset[0]) await new sql.Request(transaction).input("id", sql.Int, id).input("userId", sql.Int, req.auth!.userId).query("UPDATE dbo.UserAddresses SET IsDefault=1,UpdatedAt=SYSUTCDATETIME() WHERE Id=@id AND UserId=@userId");
    }
    await transaction.commit();
    res.json({ success: true, data: result.recordset[0] });
  } catch (error) { try { await transaction.rollback(); } catch { /* transaction may already be closed */ } next(error); }
});

router.post("/addresses/:id/default", async (req, res, next) => {
  const transaction = new sql.Transaction(pool);
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã địa chỉ không hợp lệ.");
    await transaction.begin();
    const found = await new sql.Request(transaction).input("id", sql.Int, id).input("userId", sql.Int, req.auth!.userId).query("SELECT Id FROM dbo.UserAddresses WHERE Id=@id AND UserId=@userId");
    if (!found.recordset[0]) throw new HttpError(404, "Không tìm thấy địa chỉ của bạn.");
    await new sql.Request(transaction).input("userId", sql.Int, req.auth!.userId).query("UPDATE dbo.UserAddresses SET IsDefault=0,UpdatedAt=SYSUTCDATETIME() WHERE UserId=@userId");
    await new sql.Request(transaction).input("id", sql.Int, id).input("userId", sql.Int, req.auth!.userId).query("UPDATE dbo.UserAddresses SET IsDefault=1,UpdatedAt=SYSUTCDATETIME() WHERE Id=@id AND UserId=@userId");
    await transaction.commit();
    res.json({ success: true, data: { id, is_default: true } });
  } catch (error) { try { await transaction.rollback(); } catch { /* transaction may already be closed */ } next(error); }
});

router.delete("/addresses/:id", async (req, res, next) => {
  const transaction = new sql.Transaction(pool);
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã địa chỉ không hợp lệ.");
    await transaction.begin();
    const removed = await new sql.Request(transaction).input("id", sql.Int, id).input("userId", sql.Int, req.auth!.userId).query("DELETE FROM dbo.UserAddresses OUTPUT DELETED.Id AS id,DELETED.IsDefault AS was_default WHERE Id=@id AND UserId=@userId");
    if (!removed.recordset[0]) throw new HttpError(404, "Không tìm thấy địa chỉ của bạn.");
    if (removed.recordset[0].was_default) {
      await new sql.Request(transaction).input("userId", sql.Int, req.auth!.userId).query("UPDATE dbo.UserAddresses SET IsDefault=1,UpdatedAt=SYSUTCDATETIME() WHERE UserId=@userId AND Id=(SELECT Id FROM dbo.UserAddresses WHERE UserId=@userId ORDER BY CreatedAt DESC,Id DESC LIMIT 1)");
    }
    await transaction.commit();
    res.json({ success: true, data: { id } });
  } catch (error) { try { await transaction.rollback(); } catch { /* transaction may already be closed */ } next(error); }
});

export default router;
