import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import api from "./routes/api.js";
import { razorpayWebhook } from "./controllers/core.js";
import { asyncRoute } from "./middleware/auth.js";

const app = express();
app.use(helmet());
app.use(
  cors({
    origin: (process.env.FRONTEND_URL || "http://localhost:5173")
      .split(",")
      .map((v) => v.trim()),
    credentials: true,
  }),
);
app.use(
  "/api/payments/razorpay/webhook",
  express.raw({ type: "application/json" }),
  (req, res, next) => {
    req.rawBody = req.body;
    try {
      req.body = JSON.parse(req.body.toString("utf8"));
      next();
    } catch {
      return res.status(400).send("Invalid JSON");
    }
  },
  asyncRoute(razorpayWebhook),
);
app.use(express.json({ limit: "1mb" }));
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
app.use("/api", api);
app.use((req, res) =>
  res.status(404).json({ message: "API route not found." }),
);
app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ message: err.message || "Internal server error." });
});
const port = Number(process.env.PORT || 5000);
app.listen(port, () =>
  console.log(`Uttam Library API running on port ${port}`),
);
