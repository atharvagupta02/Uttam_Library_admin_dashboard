import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import api from "./routes/api.js";
import { razorpayWebhook } from "./controllers/core.js";
import { asyncRoute } from "./middleware/auth.js";

const app = express();

const allowedOrigins = [
  "https://uttam-library-frontend.vercel.app",
  "http://localhost:5173",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean),
];

const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
  methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 204,
  maxAge: 86400,
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(helmet());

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

export default app;
