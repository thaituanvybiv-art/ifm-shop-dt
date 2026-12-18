import { useContext } from "react";
import { CompareContext } from "../contexts/CompareContext";

export function useCompare() {
  const context = useContext(CompareContext);
  if (!context) throw new Error("useCompare phải được dùng bên trong CompareProvider.");
  return context;
}
