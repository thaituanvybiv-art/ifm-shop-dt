# Chuyển backend sang MySQL

Backend hiện kết nối MySQL qua `mysql2`. Tạo cơ sở dữ liệu mới trên MySQL 8.0.16 trở lên, sau đó chạy `mysql-schema.sql` trong MySQL Workbench. File này tạo các bảng mà API đang dùng, gồm sổ địa chỉ khách hàng, thiết lập trang chủ, vai trò, hãng và phương thức giao hàng.

Trong `Backend/.env`, thay cấu hình SQL Server bằng các biến ở `Backend/.env.mysql.example` và điền tên người dùng/mật khẩu MySQL của máy bạn. Không đưa mật khẩu thật vào file mẫu hoặc chia sẻ file `.env`.

Sau khi tạo schema và cập nhật `.env`, chạy backend như trước (`npm run dev` trong thư mục `Backend`) và kiểm tra `/api/health`.

## Dữ liệu catalog đã chuyển

Catalog từ SQL Server đã được chuyển sang MySQL: 8 danh mục, 22 hãng, 190 sản phẩm, 655 phiên bản, 759 ảnh và 1.710 thông số. Mã liên kết giữa sản phẩm, phiên bản, ảnh và thông số được giữ nguyên. Ảnh vẫn nằm trong `Backend/uploads`.

Tài khoản, địa chỉ, giỏ hàng, đơn hàng và tồn kho lịch sử chưa nằm trong lần chuyển catalog này; chúng vẫn ở SQL Server.

`scripts/import-sqlserver-catalog-to-mysql.cjs` là công cụ nhập một lần và sẽ dừng nếu các bảng catalog MySQL đã có dữ liệu, để tránh ghi đè hoặc nhân đôi sản phẩm.
