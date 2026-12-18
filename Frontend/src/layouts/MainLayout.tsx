
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import StoreHeader from "./StoreHeader";
import StoreFooter from "./StoreFooter";

interface MainLayoutProps {
  children: ReactNode;
}

/** Khung giao diện chung của IFM Shop. */
export default function MainLayout({ children }: MainLayoutProps) {
  const navigate = useNavigate();

  function handleSearch(keyword: string) {
    const value = keyword.trim();
    navigate(value ? `/products?q=${encodeURIComponent(value)}` : "/products");
  }

  return (
    <div className="ifm-site-shell d-flex min-vh-100 flex-column">
      <StoreHeader onSearch={handleSearch} />
      <main className="ifm-site-main flex-grow-1">{children}</main>
      <StoreFooter />
    </div>
  );
}
