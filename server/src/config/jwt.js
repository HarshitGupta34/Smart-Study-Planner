import jwt from "jsonwebtoken";
import { HttpError } from "../utils/http.js";

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32 || secret === "your_jwt_secret_here") {
    throw new HttpError(503, "Authentication is not configured on the server.");
  }
  return secret;
}

export function createAuthToken(userId) {
  return jwt.sign({ userId }, getJwtSecret(), { expiresIn: "7d" });
}
