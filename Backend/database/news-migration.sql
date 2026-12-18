-- IFM Shop - Smartphone Tech News Schema & Curated Seed Data (MySQL 8.0+)
USE `shop_dientu`;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `NewsArticles` (
  `Id` BIGINT NOT NULL AUTO_INCREMENT,
  `Slug` VARCHAR(200) NOT NULL,
  `Title` VARCHAR(260) NOT NULL,
  `Excerpt` VARCHAR(500) NOT NULL,
  `Category` VARCHAR(80) NOT NULL,
  `Author` VARCHAR(120) NOT NULL DEFAULT 'IFM Editorial',
  `SourceName` VARCHAR(150) NULL,
  `SourceUrl` VARCHAR(500) NULL,
  `ImageUrl` VARCHAR(1000) NOT NULL,
  `ReadMinutes` INT NOT NULL DEFAULT 5,
  `IsFeatured` TINYINT(1) NOT NULL DEFAULT 0,
  `Status` VARCHAR(20) NOT NULL DEFAULT 'published',
  `ViewCount` INT NOT NULL DEFAULT 0,
  `ContentJson` LONGTEXT NOT NULL,
  `PublishedAt` DATE NOT NULL,
  `CreatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `UpdatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_NewsArticles_Slug` (`Slug`),
  KEY `IX_NewsArticles_Status_Published` (`Status`, `PublishedAt`),
  KEY `IX_NewsArticles_Category` (`Category`),
  CONSTRAINT `CK_NewsArticles_Status` CHECK (`Status` IN ('draft', 'published'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `NewsArticles` (
  `Slug`, `Title`, `Excerpt`, `Category`, `Author`, `SourceName`, `SourceUrl`,
  `ImageUrl`, `ReadMinutes`, `IsFeatured`, `Status`, `ViewCount`, `ContentJson`, `PublishedAt`
) VALUES
(
  'so-sanh-iphone-16-pro-max-galaxy-s25-ultra-xiaomi-15-ultra',
  'So sánh bộ ba flagship đỉnh cao: iPhone 16 Pro Max, Galaxy S25 Ultra và Xiaomi 15 Ultra',
  'Cuộc đua tam mã về camera Leica/200MP, chip Apple A18 Pro vs Snapdragon 8 Elite, pin 6.000 mAh và trợ lý AI trên ba mẫu smartphone đầu bảng.',
  'So sánh',
  'Ban Biên Tập IFM',
  'Tổng hợp VnExpress & PhoneArena',
  'https://vnexpress.net/so-hoa',
  'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1400&q=85',
  7,
  1,
  'published',
  1248,
  JSON_ARRAY(
    'Cuộc cạnh tranh ở phân khúc smartphone cao cấp hiện nay xoay quanh ba cái tên tiêu biểu: iPhone 16 Pro Max, Samsung Galaxy S25 Ultra và Xiaomi 15 Ultra. Mỗi thiết bị theo đuổi một triết lý riêng biệt, nhắm tới những nhóm người dùng có nhu cầu rõ ràng.',
    'Về nhiếp ảnh, Xiaomi 15 Ultra gây ấn tượng mạnh với cảm biến chính Sony LYT-900 kích thước 1 inch kết hợp ống kính tiềm vọng 200MP và chất màu Leica giàu chiều sâu. Galaxy S25 Ultra lại là lựa chọn toàn diện nhờ camera chính 200MP và hệ thống tele kép linh hoạt ở mọi tiêu cự. Trong khi đó, iPhone 16 Pro Max tiếp tục giữ vững ngôi vương quay video với định dạng ProRes Log, chuyển ống kính mượt mà và nút Camera Control chuyên dụng.',
    'Xét về hiệu năng, iPhone 16 Pro Max sử dụng chip Apple A18 Pro tối ưu sâu với iOS, còn Galaxy S25 Ultra và Xiaomi 15 Ultra trang bị Snapdragon 8 Elite với hệ thống tản nhiệt buồng hơi lớn. Cả ba đều xử lý mượt các tựa game nặng và tác vụ chỉnh sửa video 4K.',
    'Khác biệt rõ nhất nằm ở pin và sạc: Xiaomi 15 Ultra nổi bật với pin dung lượng lên đến ~6.000 mAh và sạc siêu nhanh 90W; Galaxy S25 Ultra giữ chuẩn 5.000 mAh cùng sạc 45W; còn iPhone 16 Pro Max dù dung lượng pin thấp hơn trên thông số nhưng vẫn cho thời lượng on-screen rất bền bỉ nhờ khả năng quản lý năng lượng của iOS.',
    'Tóm lại: Chọn iPhone 16 Pro Max nếu bạn ưu tiên quay video và hệ sinh thái Apple; chọn Galaxy S25 Ultra nếu cần bút S-Pen, zoom đa dụng và Galaxy AI tiếng Việt; chọn Xiaomi 15 Ultra nếu đam mê chất ảnh Leica và tốc độ sạc siêu tốc.'
  ),
  '2026-11-26'
),
(
  'cong-nghe-pin-silicon-carbon-buoc-nhay-vot-smartphone',
  'Công nghệ pin Silicon-Carbon: Vì sao smartphone mỏng nhẹ vẫn đạt 6.000–7.000 mAh?',
  'Khám phá nguyên lý vật liệu Silicon-Carbon giúp tăng mật độ năng lượng vượt trội so với pin Lithium-ion truyền thống trên các dòng flagship thế hệ mới.',
  'Công nghệ',
  'Minh Quân · IFM Tech',
  'Tổng hợp VnExpress & Tinh tế',
  'https://tinhte.vn',
  'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=1400&q=85',
  6,
  0,
  'published',
  892,
  JSON_ARRAY(
    'Thay vì dùng hoàn toàn than chì (Graphite) ở cực âm như pin Lithium-ion truyền thống, pin Silicon-Carbon (Si-C) bổ sung nguyên tử Silicon có khả năng lưu trữ ion Lithium gấp nhiều lần. Nhờ vậy, mật độ năng lượng tăng từ mức 600–750 Wh/L lên hơn 850–985 Wh/L.',
    'Bước tiến này giúp các hãng smartphone như Xiaomi, OPPO, vivo, OnePlus và realme tích hợp viên pin 6.000 mAh đến hơn 7.000 mAh vào thân máy mỏng nhẹ khoảng 8mm, không còn phải đánh đổi giữa thời lượng pin và cảm giác cầm nắm.',
    'Ngoài dung lượng lớn giúp giảm phụ thuộc vào sạc dự phòng khi chơi game hoặc chạy AI tạo sinh, pin Silicon-Carbon còn cải thiện khả năng chịu tải sạc nhanh và duy trì hiệu suất ổn định hơn trong môi trường nhiệt độ thấp.',
    'Tuy nhiên, do đặc tính giãn nở thể tích của Silicon trong quá trình sạc xả, quy trình sản xuất lõi pin Si-C phức tạp và có chi phí cao hơn. Người dùng vẫn nên kết hợp bộ sạc đạt chuẩn và tránh để máy quá nhiệt để giữ tuổi thọ pin tối ưu.'
  ),
  '2026-11-24'
),
(
  'danh-gia-xiaomi-15-flagship-nho-gon-camera-leica',
  'Đánh giá Xiaomi 15: Flagship nhỏ gọn 6.36 inch, màn hình 3.200 nit và camera Leica',
  'Thiết kế gọn tay hiếm hoi trong thế giới Android cao cấp nhưng vẫn hội tụ màn hình CrystalRes AMOLED 1.5K 120Hz, Snapdragon 8 Elite và cảm biến Light Fusion 900.',
  'Đánh giá',
  'Lan Anh · IFM Review',
  'Tổng hợp Tinh tế & VnExpress',
  'https://vnexpress.net/so-hoa',
  'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=1400&q=85',
  5,
  0,
  'published',
  745,
  JSON_ARRAY(
    'Trong bối cảnh đa số flagship đều tiến sát kích thước 6.8–6.9 inch, Xiaomi 15 trở thành làn gió mới với màn hình 6.36 inch viền siêu mỏng, dễ dàng thao tác bằng một tay nhưng không cắt giảm cấu hình.',
    'Tấm nền CrystalRes AMOLED 1.5K tần số quét 120Hz đạt độ sáng cực đại tới 3.200 nit, hiển thị sắc nét ngay cả dưới nắng gắt. Khung viền hoàn thiện chắc chắn và phân bổ trọng lượng cân đối giúp cầm lâu không mỏi.',
    'Hệ thống 3 camera 50MP hợp tác cùng Leica với cảm biến chính Light Fusion 900 mang lại dải tương phản rộng, màu sắc có chiều sâu cùng hai chế độ Leica Authentic và Leica Vibrant. Camera trước cũng hỗ trợ quay video 4K/60fps sắc nét.',
    'Với hiệu năng mạnh mẽ từ Snapdragon 8 Elite và sạc nhanh công suất cao, Xiaomi 15 là lựa chọn cực kỳ đáng cân nhắc cho người dùng yêu thích sự gọn gàng nhưng vẫn đòi hỏi trải nghiệm đầu bảng.'
  ),
  '2026-11-21'
),
(
  'oppo-find-x8-pro-va-vivo-x200-pro-cuoc-dua-camera-zoom',
  'OPPO Find X8 Pro vs vivo X200 Pro: Cuộc chiến camera Hasselblad và Zeiss',
  'Cùng dùng chip Dimensity 9400 và pin gần 6.000 mAh, đâu là điểm khác biệt giữa nút chụp nhanh Quick Button của OPPO và ống kính tiềm vọng 200MP của vivo?',
  'So sánh',
  'Hoàng Nam · IFM Review',
  'Tổng hợp FPT Shop & Tinh tế',
  'https://fptshop.com.vn/tin-tuc',
  'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=1400&q=85',
  6,
  0,
  'published',
  630,
  JSON_ARRAY(
    'Cả OPPO Find X8 Pro và vivo X200 Pro đều khai thác sức mạnh vi xử lý MediaTek Dimensity 9400 mát mẻ, ổn định cùng viên pin dung lượng lớn xấp xỉ 6.000 mAh, tạo nên cặp kỳ phùng địch thủ trong mảng nhiếp ảnh di động.',
    'OPPO Find X8 Pro nổi bật với hệ thống ống kính tiềm vọng kép 3x và 6x tinh chỉnh cùng Hasselblad, cho tông màu chân dung tự nhiên và giàu cảm xúc. Đặc biệt, nút chụp cảm ứng lực Quick Button ở cạnh phải giúp khởi động camera và zoom nhanh như máy ảnh chuyên dụng.',
    'Ở chiều ngược lại, vivo X200 Pro gây choáng ngợp với ống kính tele tiềm vọng độ phân giải 200MP hợp tác cùng Zeiss, cho khả năng zoom xa giữ chi tiết vượt trội cùng màn hình cong bốn cạnh tràn viền mượt tay.',
    'Nếu bạn thích trải nghiệm cân bằng, thao tác chụp nhanh và giao diện ColorOS thân thiện tại Việt Nam, OPPO Find X8 Pro rất phù hợp. Còn nếu ưu tiên tối đa khả năng zoom xa và chân dung bokeh phong cách Zeiss, vivo X200 Pro sẽ chiếm ưu thế.'
  ),
  '2026-11-18'
),
(
  'galaxy-ai-tieng-viet-va-nhung-nang-cap-tren-samsung-galaxy-s',
  'Galaxy AI tiếng Việt trên dòng Samsung Galaxy S: Trợ lý thông minh thực sự hữu ích?',
  'Từ phiên dịch trực tiếp, tóm tắt cuộc họp đến khoanh tròn tìm kiếm và chỉnh sửa ảnh tạo sinh, Galaxy AI đang thay đổi thói quen dùng smartphone hằng ngày.',
  'Công nghệ',
  'Ban Biên Tập IFM',
  'Tổng hợp VnExpress & CellphoneS',
  'https://cellphones.com.vn/sforum',
  'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?auto=format&fit=crop&w=1400&q=85',
  5,
  0,
  'published',
  584,
  JSON_ARRAY(
    'Samsung đang dẫn đầu trong việc bản địa hóa trí tuệ nhân tạo trên smartphone khi hỗ trợ tiếng Việt sâu cho toàn bộ bộ công cụ Galaxy AI ngay từ ngày đầu mở bán.',
    'Các tính năng được người dùng Việt sử dụng nhiều nhất gồm: Khoanh tròn để tìm kiếm (Circle to Search), Tóm tắt ghi âm cuộc họp theo từng người nói, Phiên dịch trực tiếp cuộc gọi và Trợ lý viết văn bản theo ngữ cảnh công việc.',
    'Bên cạnh đó, tính năng Hậu kỳ sáng tạo (Generative Edit) cho phép di chuyển hoặc xóa vật thể thừa trong ảnh chỉ bằng vài chạm, đồng thời tự động bù đắp hậu cảnh tự nhiên mà không cần ứng dụng bên thứ ba.',
    'Kết hợp với bút S-Pen trên bản Ultra và cam kết cập nhật phần mềm dài hạn, dòng Galaxy S tiếp tục là lựa chọn hàng đầu cho nhóm khách hàng doanh nhân và người làm việc di động.'
  ),
  '2026-11-15'
),
(
  'google-pixel-9-pro-va-realme-gt-7-pro-chon-ai-hay-hieu-nang',
  'Google Pixel 9 Pro vs realme GT 7 Pro: Chọn trải nghiệm AI thuần Google hay hiệu năng chiến game?',
  'Hai trường phái đối lập ở phân khúc cận cao cấp và cao cấp: một bên tối ưu phần mềm 7 năm cập nhật, một bên dẫn đầu về Snapdragon 8 Elite và pin 6.500 mAh.',
  'Tư vấn',
  'Thảo Vy · IFM Guide',
  'Tổng hợp Di Động Việt & XTmobile',
  'https://didongviet.vn/dchannel',
  'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=1400&q=85',
  5,
  0,
  'published',
  496,
  JSON_ARRAY(
    'Người dùng smartphone trong tầm giá 18–26 triệu đồng thường đứng trước hai lựa chọn rất rõ nét: ưu tiên trải nghiệm phần mềm thông minh mượt mà hay cấu hình phần cứng tối đa.',
    'Google Pixel 9 Pro chinh phục người yêu công nghệ bằng giao diện Android thuần không ứng dụng rác, tích hợp sâu Google Gemini và các công cụ nhiếp ảnh điện toán như Add Me, Magic Eraser cùng cam kết cập nhật 7 năm. Màu da và dải tương phản khi chụp đêm của Pixel vẫn thuộc top đầu.',
    'Ngược lại, realme GT 7 Pro là cỗ máy hiệu năng thực thụ với Snapdragon 8 Elite, màn hình tần số quét cao và viên pin dung lượng lên tới 6.500 mAh hỗ trợ sạc siêu tốc — lý tưởng cho game thủ và người di chuyển nhiều.',
    'Hãy chọn Pixel 9 Pro nếu bạn thích ảnh tự nhiên, AI thông minh và thiết kế tinh tế; chọn realme GT 7 Pro nếu ưu tiên hiệu năng chơi game mạnh nhất trên từng đồng chi phí.'
  ),
  '2026-11-12'
),
(
  'meo-bao-ve-pin-dien-thoai-iphone-android-ben-bi',
  '5 nguyên tắc vàng bảo vệ pin iPhone và Android bền bỉ sau nhiều năm sử dụng',
  'Áp dụng quy tắc sạc 20%–80%, kiểm soát nhiệt độ khi sạc nhanh và loại bỏ lầm tưởng sạc 8 tiếng cho 3 lần đầu giúp giảm chai pin hiệu quả.',
  'Thủ thuật',
  'Minh Quân · IFM Tech',
  'Tổng hợp VnExpress & Điện Máy Xanh',
  'https://vnexpress.net/so-hoa',
  'https://images.unsplash.com/photo-1585338107529-13afc5f02586?auto=format&fit=crop&w=1400&q=85',
  4,
  0,
  'published',
  1015,
  JSON_ARRAY(
    'Dù điện thoại dùng pin Lithium-ion truyền thống hay pin Silicon-Carbon thế hệ mới, thói quen sạc và nhiệt độ vận hành vẫn quyết định trực tiếp đến tốc độ chai pin.',
    '1. Duy trì mức pin lý tưởng 20%–80%: Tránh để máy cạn sạch về 0% gây sập nguồn thường xuyên. Hãy bật Sạc pin được tối ưu hóa trên iPhone hoặc chế độ Bảo vệ pin (giới hạn 80–85%) trên Samsung, Xiaomi, OPPO.',
    '2. Kiểm soát nhiệt độ: Không vừa cắm sạc nhanh vừa chơi game đồ họa nặng hay quay phim 4K kéo dài. Nhiệt độ cao kết hợp dòng sạc lớn là nguyên nhân hàng đầu gây phồng và giảm tuổi thọ cell pin.',
    '3. Dùng củ và cáp sạc chuẩn hãng: Ưu tiên phụ kiện chính hãng hoặc thương hiệu đạt chuẩn PD/PPS uy tín để dòng điện ổn định, bảo vệ cả IC nguồn lẫn viên pin.',
    '4. Bỏ quan niệm sạc 8 tiếng 3 lần đầu: Pin smartphone hiện đại đã được kích hoạt từ nhà máy, bạn chỉ cần dùng bình thường ngay khi mở hộp và thay pin khi dung lượng tối đa xuống dưới 80%.'
  ),
  '2026-11-08'
),
(
  'kinh-nghiem-chon-mua-dien-thoai-chinh-hang-theo-ngan-sach',
  'Kinh nghiệm chọn mua điện thoại chính hãng 2026 theo từng mức ngân sách',
  'Hướng dẫn chọn dung lượng RAM/ROM hợp lý, kiểm tra màn hình 120Hz, chính sách bảo hành và tránh mua thừa cấu hình không cần thiết.',
  'Tư vấn',
  'Thảo Vy · IFM Guide',
  'Tổng hợp CellphoneS & FPT Shop',
  'https://cellphones.com.vn/sforum',
  'https://images.unsplash.com/photo-1556656793-08538906a9f8?auto=format&fit=crop&w=1400&q=85',
  5,
  0,
  'published',
  672,
  JSON_ARRAY(
    'Trước khi chọn mua smartphone mới, bước quan trọng nhất là xác định 2 nhu cầu chính bạn dùng nhiều nhất mỗi ngày: chụp ảnh/quay video, chơi game, làm việc văn phòng hay pin bền cả ngày.',
    'Ở phân khúc phổ thông và tầm trung (6–12 triệu đồng), bạn đã có thể sở hữu màn hình AMOLED 120Hz, bộ nhớ tối thiểu 128GB–256GB và sạc nhanh 45W–67W từ các dòng Samsung Galaxy A, Xiaomi Redmi Note, OPPO Reno hay realme.',
    'Với phân khúc cận cao cấp và flagship (trên 15 triệu đồng), hãy ưu tiên phiên bản từ 256GB trở lên vì ảnh độ phân giải cao và ứng dụng AI chiếm khá nhiều bộ nhớ. Đừng quên kiểm tra thời gian cam kết cập nhật hệ điều hành và bảo mật.',
    'Cuối cùng, hãy chọn mua máy chính hãng có hóa đơn, bảo hành minh bạch và hỗ trợ kiểm tra phiên bản màu sắc, dung lượng trực tiếp tại IFM Shop để yên tâm sử dụng lâu dài.'
  ),
  '2026-11-04'
)
ON DUPLICATE KEY UPDATE
  `Title` = VALUES(`Title`),
  `Excerpt` = VALUES(`Excerpt`),
  `Category` = VALUES(`Category`),
  `Author` = VALUES(`Author`),
  `SourceName` = VALUES(`SourceName`),
  `SourceUrl` = VALUES(`SourceUrl`),
  `ImageUrl` = VALUES(`ImageUrl`),
  `ReadMinutes` = VALUES(`ReadMinutes`),
  `IsFeatured` = VALUES(`IsFeatured`),
  `Status` = VALUES(`Status`),
  `ContentJson` = VALUES(`ContentJson`),
  `PublishedAt` = VALUES(`PublishedAt`);
