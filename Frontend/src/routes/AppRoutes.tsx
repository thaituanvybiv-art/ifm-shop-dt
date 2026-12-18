import AdminRoute from "./AdminRoute";
import DashboardPage from "../pages/admin/DashboardPage";
import AdminProductListPage from "../pages/admin/products/AdminProductListPage";
import AdminProductCreatePage from "../pages/admin/products/AdminProductCreatePage";
import AdminProductEditPage from "../pages/admin/products/AdminProductEditPage";
import AdminBrandPage from "../pages/admin/brands/AdminBrandPage";
import AdminCategoryPage from "../pages/admin/categories/AdminCategoryPage";
import AdminNewsPage from "../pages/admin/news/AdminNewsPage";
import AdminOrderPage from "../pages/admin/orders/AdminOrderPage";
import AdminUserPage from "../pages/admin/users/AdminUserPage";
import InventoryPage from "../pages/admin/inventory/InventoryPage";
import StocktakePage from "../pages/admin/inventory/StocktakePage";
import HomepageProductsPage from "../pages/admin/HomepageProductsPage";
import AdminChatPage from "../pages/admin/chat/AdminChatPage";

import { Route, Routes } from "react-router-dom";
import HomePage from "../pages/home/HomePage";
import ProductsPage from "../pages/products/ProductsPage";
import ProductDetailPage from "../pages/products/ProductDetailPage";
import CategoryPage from "../pages/categories/CategoryPage";
import CartPage from "../pages/cart/CartPage";
import CheckoutPage from "../pages/checkout/CheckoutPage";
import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";
import OrderSuccessPage from "../pages/orders/OrderSuccessPage";
import OrderHistoryPage from "../pages/orders/OrderHistoryPage";
import OrderDetailPage from "../pages/orders/OrderDetailPage";
import AccountPage from "../pages/account/AccountPage";
import PaymentResultPage from "../pages/payment/PaymentResultPage";
import NotFoundPage from "../pages/errors/NotFoundPage";
import UnauthorizedPage from "../pages/errors/UnauthorizedPage";
import ProtectedRoute from "./ProtectedRoute";
import NewsPage from "../pages/news/NewsPage";
import NewsDetailPage from "../pages/news/NewsDetailPage";
import CategoriesPage from "../pages/categories/CategoryPage";
export default function AppRoutes() {
  return (
    <Routes>
      <Route
  path="/admin"
  element={
    <AdminRoute>
      <DashboardPage />
    </AdminRoute>
  }
/>

<Route
  path="/admin/products"
  element={
    <AdminRoute roles={["ADMIN", "WAREHOUSE"]}>
      <AdminProductListPage />
    </AdminRoute>
  }
/>

<Route
  path="/admin/products/new"
  element={
    <AdminRoute>
      <AdminProductCreatePage />
    </AdminRoute>
  }
/>

<Route
  path="/admin/products/:productId/edit"
  element={
    <AdminRoute>
      <AdminProductEditPage />
    </AdminRoute>
  }
/>
<Route path="/admin/categories" element={<AdminRoute><AdminCategoryPage /></AdminRoute>} />
<Route path="/admin/news" element={<AdminRoute><AdminNewsPage /></AdminRoute>} />
<Route path="/admin/brands" element={<AdminRoute><AdminBrandPage /></AdminRoute>} />
<Route path="/admin/orders" element={<AdminRoute roles={["ADMIN", "SALES", "WAREHOUSE"]}><AdminOrderPage /></AdminRoute>} />
<Route path="/admin/users" element={<AdminRoute roles={["ADMIN", "SALES", "WAREHOUSE"]}><AdminUserPage /></AdminRoute>} />
<Route path="/admin/chat" element={<AdminRoute roles={["ADMIN", "SALES", "WAREHOUSE"]}><AdminChatPage /></AdminRoute>} />
<Route path="/admin/inventory" element={<AdminRoute roles={["ADMIN", "WAREHOUSE"]}><InventoryPage /></AdminRoute>} />
<Route path="/admin/stocktakes" element={<AdminRoute roles={["ADMIN", "WAREHOUSE"]}><StocktakePage /></AdminRoute>} />
<Route path="/admin/homepage-products" element={<AdminRoute><HomepageProductsPage /></AdminRoute>} />
      <Route path="/" element={<HomePage />} />
      <Route path="/products" element={<ProductsPage />} />
      <Route path="/products/:identifier" element={<ProductDetailPage />} />
      <Route path="/categories/:slug" element={<CategoryPage />} />
      <Route path="/cart" element={<CartPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/order-success" element={<OrderSuccessPage />} />
      <Route path="/payment/result" element={<PaymentResultPage />} />
      <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
      <Route path="/orders" element={<ProtectedRoute><OrderHistoryPage /></ProtectedRoute>} />
      <Route path="/orders/:orderId" element={<ProtectedRoute><OrderDetailPage /></ProtectedRoute>} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route path="*" element={<NotFoundPage />} />
      <Route path="/news" element={<NewsPage />} />
      <Route path="/news/:slug" element={<NewsDetailPage />} />
      <Route path="/categories" element={<CategoriesPage />} />
    </Routes>
  );
}
