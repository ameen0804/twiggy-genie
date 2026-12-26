import { Request, Response, NextFunction } from "express";
import { authenticateToken } from "../services/auth.service";

// Check whether the request has a valid login token
export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Authentication token is required."
    });
  }

  const token = authHeader.split(" ")[1];

  const userId = authenticateToken(token);

  if (!userId) {
    return res.status(401).json({
      error: "Invalid authentication token."
    });
  }

  res.locals.userId = userId;

  next();
}