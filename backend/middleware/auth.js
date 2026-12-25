import jwt from "jsonwebtoken";

function readToken(req, res) {
  const token = String(req.headers.authorization || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  if (!token) {
    res.status(401).json({ message: "Login required." });
    return null;
  }
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    res.status(401).json({ message: "Session expired. Please log in again." });
    return null;
  }
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    const payload = readToken(req, res);
    if (!payload) return;
    if (!roles.includes(payload.role)) {
      return res
        .status(403)
        .json({
          message: "You do not have permission to access this resource.",
        });
    }
    req.user = payload;
    if (payload.role === "admin") req.admin = payload;
    next();
  };
}

export const requireAdmin = requireRoles("admin");
export const requireStaff = requireRoles("staff");
export const requireStudent = requireRoles("student");

export function asyncRoute(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}
