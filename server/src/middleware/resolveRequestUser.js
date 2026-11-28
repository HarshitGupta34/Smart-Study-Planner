import { DEMO_USER_ID } from "../config/demo.js";
import { getDatabasePool } from "../config/database.js";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/jwt.js";
import { HttpError, isUuid } from "../utils/http.js";

export async function resolveRequestUser(request, _response, next) {
  try {
    const authorization = request.get("Authorization");
    let userId;
    if (authorization !== undefined) {
      const match = /^Bearer\s+(.+)$/i.exec(authorization);
      if (!match) throw new HttpError(401, "A valid bearer token is required.");
      try {
        const payload = jwt.verify(match[1], getJwtSecret());
        userId = payload.userId;
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(401, "The access token is invalid or expired.");
      }
    } else {
      userId = request.get("X-User-Id") ?? DEMO_USER_ID;
    }
    if (!isUuid(userId)) throw new HttpError(401, "A valid demo user session is required.");
    const [rows] = await getDatabasePool().execute(
      "SELECT id, display_name AS displayName, email_normalized AS email FROM users WHERE id = ?",
      [userId],
    );
    if (!rows.length) throw new HttpError(401, "The requested demo user does not exist.");
    request.user = rows[0];
    next();
  } catch (error) {
    next(error);
  }
}
