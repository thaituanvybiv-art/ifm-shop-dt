import "express-serve-static-core";

declare module "express-serve-static-core" {
  interface Request {
    auth?: {
      userId: number;
      email: string;
      roles: string[];
    };
  }
}
