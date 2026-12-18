# IFM Shop — Website Thương Mại Điện Tử Bán Điện Thoại & Thiết Bị Điện Tử

Hệ thống website thương mại điện tử Full-Stack xây dựng cho cửa hàng kinh doanh điện thoại thông minh và hỗ trợ mở rộng linh hoạt sang đa ngành hàng thiết bị điện tử (**Điện thoại, Laptop, Tivi, Phụ kiện** và các ngành hàng mới do Quản trị viên tự tạo).

---

## 1. Tính năng chính

### Phân hệ Khách hàng (Storefront)
- **Trang chủ & Danh mục đa ngành hàng:** Hiển thị sản phẩm khuyến mãi, mới nhất, nổi bật, thương hiệu và danh mục động.
- **Trang Cửa hàng lọc động:** Bộ lọc tự thích ứng theo ngành hàng (RAM/bộ nhớ cho Điện thoại; CPU/RAM/SSD cho Laptop; kích thước/QLED/OLED cho Tivi), lọc khoảng giá, tìm kiếm, sắp xếp và phân trang.
- **Chi tiết sản phẩm & So sánh động:** Thư viện tối đa 8 ảnh, chọn biến thể (màu sắc, RAM, bộ nhớ, kích thước) cập nhật giá & tồn kho thực tế, bảng thông số kỹ thuật JSON (`Specifications`), thời gian bảo hành (`WarrantyMonths`) và khay so sánh tối đa 4 sản phẩm.
- **Giỏ hàng & Thanh toán:** Giỏ hàng đồng bộ MySQL theo biến thể, đăng ký/đăng nhập bảo mật (`scrypt` + JWT HS256), quản lý Sổ địa chỉ Việt Nam, đặt hàng COD / Chuyển khoản VietQR trừ tồn kho trong Transaction, theo dõi/hủy đơn hoàn tồn/đổi trả.
- **Tin tức công nghệ & Chat hỗ trợ:** Đọc bài viết tin tức công nghệ và trò chuyện trực tuyến với đội ngũ tư vấn.

### Phân hệ Quản trị (Admin Portal — Phân quyền RBAC)
- **4 vai trò độc lập:** `CUSTOMER`, `SALES` (Nhân viên bán hàng), `WAREHOUSE` (Nhân viên kho), `ADMIN` (Quản trị viên).
- **Dashboard thống kê:** Chỉ số tổng quan và 3 biểu đồ tương tác (xu hướng doanh thu, trạng thái đơn hàng, so sánh thương hiệu).
- **Quản lý cửa hàng:** CRUD Danh mục, Thương hiệu, Sản phẩm (upload tối đa 8 ảnh kiểm tra magic bytes, biến thể SKU, thông số kỹ thuật JSON động có mẫu nhanh theo ngành hàng, bảo hành), Sản phẩm trang chủ & khuyến mãi, Quản lý & đăng Tin tức, Quản lý Đơn hàng, Người dùng và Chat CSKH đa nhân viên.
- **Quản lý kho hàng:** Tồn kho chi tiết theo biến thể SKU, Nhà cung cấp, Phiếu nhập kho, Nhật ký xuất/nhập kho và Phiếu kiểm kê kho tự tính chênh lệch.

---

## 2. Công nghệ sử dụng

- **Frontend:** React 19, TypeScript, Vite 8, React Router 7, Axios, Bootstrap 5, React-Bootstrap.
- **Backend:** Node.js, Express 5, TypeScript, `mysql2`, `cors`, `dotenv`.
- **Cơ sở dữ liệu:** MySQL 8.0 (InnoDB Transaction + kiểu cột `JSON`).
- **Bảo mật:** Mã hóa mật khẩu `scrypt` + `timingSafeEqual`, xác thực JWT HS256, phân quyền RBAC 2 lớp, truy vấn tham số hóa chống SQL Injection.

---

## 3. Yêu cầu môi trường

- **Node.js:** phiên bản `18.x` trở lên (khuyên dùng `20.x` hoặc `22.x`).
- **MySQL Server:** phiên bản `8.0.16` trở lên (có thể dùng MySQL Workbench, XAMPP hoặc Laragon).

---

## 4. Hướng dẫn cài đặt và chạy dự án

### Bước 1: Tải mã nguồn
```bash
git clone https://github.com/thaituanvybiv-art/ifm-shop-dt.git
cd ifm-shop-dt
```

### Bước 2: Khởi tạo cơ sở dữ liệu MySQL (`shop_dientu`)
Mở **MySQL Workbench** (hoặc terminal `mysql`) và chạy lần lượt **4 tệp SQL** trong thư mục `Backend/database/` theo đúng thứ tự sau:

1. `Backend/database/mysql-schema.sql` — Tạo CSDL `shop_dientu`, toàn bộ bảng chính và dữ liệu gốc (Brands, Roles, ShippingMethods).
2. `Backend/database/multi-category-migration.sql` — Thêm cột `Specifications` (JSON), `WarrantyMonths` và nạp dữ liệu mẫu Điện thoại, Laptop, Tivi, Phụ kiện.
3. `Backend/database/support-chat-migration.sql` — Tạo các bảng cho hệ thống Chat hỗ trợ đa nhân viên.
4. `Backend/database/news-migration.sql` — Tạo bảng `NewsArticles` và nạp 8 bài viết tin tức công nghệ mẫu.

*(Xem thêm hướng dẫn chi tiết MySQL tại `Backend/database/MYSQL-SETUP.md`.)*

### Bước 3: Cấu hình biến môi trường và chạy Backend
1. Tạo tệp `Backend/.env` (dựa trên mẫu `Backend/.env.mysql.example`) với nội dung:

```env
PORT=5000
FRONTEND_URL=http://localhost:5173

DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=shop_dientu
DB_USER=root
DB_PASSWORD=mat_khau_mysql_cua_ban
DB_CONNECTION_LIMIT=10

# Chuỗi bí mật ký JWT (bắt buộc tối thiểu 32 ký tự)
JWT_SECRET=ifm_shop_jwt_secret_key_toi_thieu_32_ky_tu_2026
```

2. Cài đặt thư viện và khởi chạy Backend:
```bash
cd Backend
npm install
npm run dev
```

3. Kiểm tra kết nối Backend – MySQL bằng trình duyệt tại:
   `http://localhost:5000/api/health`
   → Trả về `{"success":true,"message":"IFM Shop API và MySQL đang hoạt động."}` là thành công.

### Bước 4: Cài đặt và chạy Frontend
Mở một cửa sổ terminal mới tại thư mục gốc dự án:
```bash
cd Frontend
npm install
npm run dev
```
Sau đó truy cập ứng dụng trên trình duyệt tại địa chỉ: **`http://localhost:5173`**

---

## 5. Kiểm tra biên dịch Production

```bash
# Kiểm tra biên dịch TypeScript Backend
cd Backend && npm run build

# Kiểm tra kiểu TypeScript và đóng gói Vite Frontend
cd Frontend && npm run build
```

---

## 6. Cấu trúc thư mục

```text
ifm-shop-dt/
├── Backend/
│   ├── database/          # Bộ script SQL khởi tạo & migration CSDL shop_dientu
│   ├── scripts/           # Script hỗ trợ nạp dữ liệu danh mục sản phẩm
│   ├── src/
│   │   ├── config/        # Kết nối MySQL Pool & Transaction (database.ts)
│   │   ├── controllers/   # Xử lý yêu cầu API (auth, product, adminProduct, cart, order...)
│   │   ├── middlewares/   # Xác thực JWT, phân quyền RBAC, xử lý lỗi tập trung
│   │   ├── repositories/  # Truy vấn CSDL sản phẩm
│   │   ├── routes/        # Định tuyến RESTful API (/api/*)
│   │   ├── services/      # Nghiệp vụ đặt hàng Transaction, giỏ hàng, sản phẩm
│   │   └── utils/         # Tiện ích chuẩn hóa thông số kỹ thuật JSON
│   └── .env.mysql.example # File mẫu cấu hình biến môi trường
├── Frontend/
│   └── src/
│       ├── components/    # Component tái sử dụng (ProductCard, CompareTray, ProductSpecsEditor...)
│       ├── contexts/      # AuthContext, CartContext, CompareContext, ThemeContext
│       ├── hooks/         # Custom hooks (useAuth, useCart, useCompare)
│       ├── layouts/       # MainLayout, StoreHeader, StoreFooter, AdminLayout
│       ├── pages/         # Các trang Storefront và toàn bộ trang quản trị Admin
│       ├── routes/        # AppRoutes, ProtectedRoute, AdminRoute
│       ├── services/      # Tầng gọi API Axios
│       ├── types/         # Khai báo kiểu TypeScript
│       └── utils/         # Định dạng giá, xử lý URL ảnh, bộ lọc
├── .gitignore
└── README.md
```
