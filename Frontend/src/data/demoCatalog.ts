import type { Product, ProductVariant } from "../types/product";

export const DEMO_CATALOG_MODE = false;

type DemoProductSeed = {
  id: number;
  category: string;
  brand: string;
  name: string;
  slug: string;
  price: number;
  image: string;
  colorNames: string[];
  versions: Array<{ ram?: string; storage?: string; size?: string; priceDelta: number }>;
  description: string;
};

const image = (photo: string) => `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=900&q=85`;

const seed: DemoProductSeed[] = [
  { id: 101, category: "Điện thoại", brand: "Apple", name: "iPhone 16 Pro 256GB", slug: "iphone-16-pro-256gb", price: 28990000, image: image("photo-1592750475338-74b7b21085ab"), colorNames: ["Titan sa mạc", "Titan tự nhiên", "Titan đen"], versions: [{ storage: "256 GB", priceDelta: 0 }, { storage: "512 GB", priceDelta: 5000000 }, { storage: "1 TB", priceDelta: 10000000 }], description: "iPhone Pro với camera chuyên nghiệp, màn hình sáng rõ và hiệu năng mạnh mẽ cho công việc lẫn giải trí." },
  { id: 102, category: "Điện thoại", brand: "Samsung", name: "Samsung Galaxy S25 Ultra", slug: "samsung-galaxy-s25-ultra", price: 33990000, image: image("photo-1511707171634-5f897ff02aa9"), colorNames: ["Đen Titan", "Xám Titan", "Bạc Titan"], versions: [{ ram: "12 GB", storage: "256 GB", priceDelta: 0 }, { ram: "12 GB", storage: "512 GB", priceDelta: 4000000 }, { ram: "12 GB", storage: "1 TB", priceDelta: 9000000 }], description: "Thiết kế cao cấp, màn hình lớn, bút S Pen và hệ thống camera đa dụng cho người dùng cần một thiết bị toàn diện." },
  { id: 103, category: "Điện thoại", brand: "Xiaomi", name: "Xiaomi 15 5G", slug: "xiaomi-15-5g", price: 22990000, image: image("photo-1598327105666-5b89351aff97"), colorNames: ["Đen", "Trắng", "Xanh"], versions: [{ ram: "12 GB", storage: "256 GB", priceDelta: 0 }, { ram: "12 GB", storage: "512 GB", priceDelta: 2500000 }], description: "Điện thoại flagship gọn nhẹ với màn hình sắc nét, sạc nhanh và camera phục vụ tốt nhu cầu hằng ngày." },
  { id: 104, category: "Laptop", brand: "ASUS", name: "ASUS Vivobook 14 OLED", slug: "asus-vivobook-14-oled", price: 18990000, image: image("photo-1496181133206-80ce9b88a853"), colorNames: ["Bạc", "Đen"], versions: [{ ram: "16 GB", storage: "512 GB", priceDelta: 0 }, { ram: "16 GB", storage: "1 TB", priceDelta: 3000000 }], description: "Laptop mỏng nhẹ với màn hình OLED, phù hợp học tập, văn phòng và làm việc linh hoạt." },
  { id: 105, category: "Laptop", brand: "Apple", name: "MacBook Air 13 M3", slug: "macbook-air-13-m3", price: 27990000, image: image("photo-1517336714731-489689fd1ca8"), colorNames: ["Bạc", "Xám không gian", "Ánh sao"], versions: [{ ram: "8 GB", storage: "256 GB", priceDelta: 0 }, { ram: "16 GB", storage: "512 GB", priceDelta: 7000000 }], description: "MacBook Air mỏng nhẹ, pin bền và vận hành êm, dành cho học tập và công việc di động." },
  { id: 106, category: "Laptop", brand: "Lenovo", name: "Lenovo LOQ 15 Gaming", slug: "lenovo-loq-15-gaming", price: 24990000, image: image("photo-1603302576837-37561b2e2302"), colorNames: ["Xám", "Đen"], versions: [{ ram: "16 GB", storage: "512 GB", priceDelta: 0 }, { ram: "24 GB", storage: "1 TB", priceDelta: 5500000 }], description: "Laptop hiệu năng cao với card đồ họa rời, tản nhiệt tối ưu cho chơi game và sáng tạo nội dung." },
  { id: 107, category: "Tablet", brand: "Apple", name: "iPad Air 11 inch Wi‑Fi", slug: "ipad-air-11-wifi", price: 15990000, image: image("photo-1544244015-0df4b3ffc6b0"), colorNames: ["Xanh", "Tím", "Ánh sao"], versions: [{ storage: "128 GB", priceDelta: 0 }, { storage: "256 GB", priceDelta: 3500000 }, { storage: "512 GB", priceDelta: 9000000 }], description: "Máy tính bảng mỏng nhẹ cho học tập, ghi chú, vẽ sáng tạo và giải trí." },
  { id: 108, category: "Tablet", brand: "Samsung", name: "Samsung Galaxy Tab S10 FE", slug: "galaxy-tab-s10-fe", price: 12990000, image: image("photo-1561154464-82e9adf32764"), colorNames: ["Xám", "Bạc"], versions: [{ storage: "128 GB", priceDelta: 0 }, { storage: "256 GB", priceDelta: 2500000 }], description: "Tablet màn hình rộng kèm bút S Pen, hỗ trợ ghi chú và làm việc đa nhiệm." },
  { id: 109, category: "Tivi", brand: "Samsung", name: "Samsung Smart TV 4K 55 inch", slug: "samsung-smart-tv-4k-55", price: 14990000, image: image("photo-1593359677879-a4bb92f829d1"), colorNames: ["Đen"], versions: [{ size: "55 inch", priceDelta: 0 }, { size: "65 inch", priceDelta: 7000000 }], description: "Smart TV 4K với hình ảnh sắc nét, giao diện giải trí dễ sử dụng và thiết kế viền mỏng." },
  { id: 110, category: "Tivi", brand: "LG", name: "LG OLED evo 4K 55 inch", slug: "lg-oled-evo-4k-55", price: 28990000, image: image("photo-1593784991095-a205069470b6"), colorNames: ["Đen"], versions: [{ size: "55 inch", priceDelta: 0 }, { size: "65 inch", priceDelta: 12000000 }], description: "Màn hình OLED tự phát sáng cho sắc đen sâu và màu sắc sống động trong không gian giải trí tại nhà." },
  { id: 111, category: "Đồng hồ", brand: "Apple", name: "Apple Watch Series 10 GPS", slug: "apple-watch-series-10-gps", price: 10990000, image: image("photo-1434493789847-2f02dc6ca35d"), colorNames: ["Đen bóng", "Vàng hồng", "Bạc"], versions: [{ size: "42 mm", priceDelta: 0 }, { size: "46 mm", priceDelta: 1000000 }], description: "Đồng hồ thông minh theo dõi vận động và sức khỏe, đồng bộ liền mạch với iPhone." },
  { id: 112, category: "Đồng hồ", brand: "Garmin", name: "Garmin Forerunner 265", slug: "garmin-forerunner-265", price: 10990000, image: image("photo-1523275335684-37898b6baf30"), colorNames: ["Đen", "Trắng", "Xanh"], versions: [{ size: "46 mm", priceDelta: 0 }], description: "Đồng hồ GPS chuyên cho luyện tập với chỉ số thể thao chi tiết và thời lượng pin dài." },
  { id: 113, category: "Camera", brand: "Canon", name: "Canon EOS R50 Kit 18–45mm", slug: "canon-eos-r50-kit", price: 18990000, image: image("photo-1516035069371-29a1b244cc32"), colorNames: ["Đen", "Trắng"], versions: [{ storage: "Thân máy", priceDelta: 0 }, { storage: "Kèm ống kính 18–45mm", priceDelta: 2500000 }], description: "Máy ảnh mirrorless nhỏ gọn, lấy nét nhanh, phù hợp chụp ảnh gia đình và sáng tạo nội dung." },
  { id: 114, category: "Camera", brand: "Sony", name: "Sony Alpha a6400 Kit", slug: "sony-alpha-a6400-kit", price: 21990000, image: image("photo-1502920917128-1aa500764cbd"), colorNames: ["Đen"], versions: [{ storage: "Thân máy", priceDelta: 0 }, { storage: "Kèm ống kính 16–50mm", priceDelta: 3000000 }], description: "Máy ảnh mirrorless lấy nét nhanh, hỗ trợ quay video chất lượng cao cho vlog và du lịch." },
  { id: 115, category: "Âm thanh", brand: "Sony", name: "Sony WH‑1000XM5", slug: "sony-wh-1000xm5", price: 7990000, image: image("photo-1505740420928-5e560c06d30e"), colorNames: ["Đen", "Bạc", "Xanh đêm"], versions: [{ storage: "Bluetooth", priceDelta: 0 }], description: "Tai nghe chụp tai chống ồn chủ động, âm thanh cân bằng và đeo thoải mái khi di chuyển." },
  { id: 116, category: "Âm thanh", brand: "JBL", name: "Loa Bluetooth JBL Charge 5", slug: "jbl-charge-5", price: 3290000, image: image("photo-1608043152269-423dbba4e7e1"), colorNames: ["Đen", "Xanh", "Đỏ"], versions: [{ storage: "Bluetooth", priceDelta: 0 }], description: "Loa Bluetooth di động âm thanh mạnh, pin lâu và thiết kế phù hợp cho những chuyến đi." },
  { id: 117, category: "Phụ kiện", brand: "Logitech", name: "Chuột không dây Logitech MX Master 3S", slug: "logitech-mx-master-3s", price: 2490000, image: image("photo-1527814050087-3793815479db"), colorNames: ["Đen", "Xám"], versions: [{ storage: "USB-C", priceDelta: 0 }], description: "Chuột công thái học cho công việc, cuộn chính xác và kết nối được nhiều thiết bị." },
  { id: 118, category: "Phụ kiện", brand: "Anker", name: "Sạc nhanh Anker 65W GaN", slug: "anker-sac-nhanh-65w-gan", price: 1190000, image: image("photo-1583863788434-e58a36330cf0"), colorNames: ["Trắng", "Đen"], versions: [{ storage: "65 W", priceDelta: 0 }], description: "Củ sạc GaN nhỏ gọn hỗ trợ sạc nhanh nhiều thiết bị qua cổng USB-C." },
];

function variantsFor(product: DemoProductSeed): ProductVariant[] {
  let id = product.id * 100;
  return product.versions.flatMap((version, versionIndex) => product.colorNames.map((color, colorIndex) => {
    const stock = (versionIndex + colorIndex) % 4 === 0 ? 0 : 2 + ((product.id + versionIndex + colorIndex) % 8);
    const price = product.price + version.priceDelta;
    return {
      id: id++, sku: `${product.id}-${versionIndex + 1}-${colorIndex + 1}`,
      variant_name: [version.ram, version.storage, version.size, color].filter(Boolean).join(" / "),
      color, ram: version.ram ?? null, storage: version.storage ?? null, size: version.size ?? null,
      price, stock_quantity: stock, status: (stock > 0 ? "active" : "out_of_stock") as ProductVariant["status"],
    };
  }));
}

export const demoProducts: Array<Product & { sale_price?: number; is_featured?: boolean }> = seed.map((product) => {
  const variants = variantsFor(product);
  const categoryId = -(["Điện thoại", "Laptop", "Tablet", "Tivi", "Đồng hồ", "Camera", "Âm thanh", "Phụ kiện"].indexOf(product.category) + 1);
  const brandId = -([...new Set(seed.map((item) => item.brand))].indexOf(product.brand) + 1);
  return {
    id: product.id, category_id: categoryId, category_name: product.category,
    brand_id: brandId, brand_name: product.brand, brand_slug: product.brand.toLocaleLowerCase("vi").replace(/ /g, "-"),
    name: product.name, slug: product.slug, description: product.description,
    price: product.price, stock_quantity: variants.reduce((sum, variant) => sum + variant.stock_quantity, 0),
    sale_price: product.id % 3 === 0 ? Math.round(product.price * 0.94) : undefined,
    is_featured: product.id % 2 === 0,
    image_url: product.image,
    images: [{ id: product.id, url: product.image, alt_text: product.name, is_primary: true }],
    variants,
    specifications: [
      { id: product.id * 10 + 1, spec_group: "Thông tin", spec_name: "Danh mục", spec_value: product.category, sort_order: 1 },
      { id: product.id * 10 + 2, spec_group: "Thông tin", spec_name: "Thương hiệu", spec_value: product.brand, sort_order: 2 },
      { id: product.id * 10 + 3, spec_group: "Thông tin", spec_name: "Bảo hành", spec_value: "12 tháng", sort_order: 3 },
    ],
    status: "active", created_at: new Date(Date.now() - product.id * 86400000).toISOString(),
  };
});

export const demoCategories = ["Điện thoại", "Laptop", "Tablet", "Tivi", "Đồng hồ", "Camera", "Âm thanh", "Phụ kiện"].map((name, index) => ({
  id: -(index + 1), name, slug: name.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
}));

export const demoBrands = [...new Set(seed.map((product) => product.brand))].map((name, index) => ({
  id: -(index + 1), name, slug: name.toLocaleLowerCase("vi").replace(/ /g, "-"), logo_url: null, description: `Thương hiệu ${name}`, product_count: seed.filter((product) => product.brand === name).length,
}));

export function findDemoProduct(identifier: string): Product | undefined {
  const normalized = identifier.toLocaleLowerCase("vi");
  return demoProducts.find((product) => product.slug.toLocaleLowerCase("vi") === normalized || String(product.id) === normalized);
}
