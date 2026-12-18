import { readFile } from "node:fs/promises";
import path from "node:path";
import sql from "mssql";
import { connectDatabase, pool } from "../src/config/database";
type Entry={slug:string;price_type:string};
async function main(){
  const entries=JSON.parse(await readFile(path.resolve("database/tv-catalog-import.json"),"utf8")) as Entry[];
  await connectDatabase(); const tx=new sql.Transaction(pool); let updated=0;
  try{
    await tx.begin();
    for(const entry of entries){
      const result=await new sql.Request(tx).input("slug",sql.VarChar(220),entry.slug).input("note",sql.NVarChar(300),entry.price_type)
        .query("UPDATE ps SET SpecValue=@note FROM dbo.ProductSpecs ps INNER JOIN dbo.Products p ON p.Id=ps.ProductId WHERE p.Slug=@slug AND ps.SpecName=N'Giá tham khảo'; UPDATE dbo.Products SET Description=REPLACE(Description,N'Giá tham khảo theo danh sách bán lẻ; cần rà soát khi cập nhật.',@note) WHERE Slug=@slug; SELECT @@ROWCOUNT AS affected;");
      updated+=Number(result.recordset.at(-1)?.affected??0);
    }
    await tx.commit(); console.log(JSON.stringify({entries:entries.length,updatedPriceNotes:updated},null,2));
  }catch(error){try{await tx.rollback();}catch{/* Transaction may have closed. */}throw error;}finally{await pool.close();}
}
void main().catch(error=>{console.error(error instanceof Error?error.message:error);process.exitCode=1;});
