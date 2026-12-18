import { Router } from "express";
import { getProductByIdentifier, listProducts } from "../controllers/product.controller";

const router = Router();
router.get("/", listProducts);
router.get("/:identifier", getProductByIdentifier);
export default router;
