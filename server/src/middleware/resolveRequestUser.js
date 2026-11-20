import { DEMO_USER_ID } from "../config/demo.js";
import { getDatabasePool } from "../config/database.js";
import { HttpError, isUuid } from "../utils/http.js";

export async function resolveRequestUser(request, _response, next) {
  try {
    const userId = request.get("X-User-Id") ?? DEMO_USER_ID;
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
