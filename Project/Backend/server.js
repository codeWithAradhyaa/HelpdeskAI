
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import connectDB from "./config/db.js";

// Routes import
import authRoutes from "./routes/auth.js";
import ticketRoutes from "./routes/tickets.js";
import messageRoutes from "./routes/messages.js";
import userRoutes from "./routes/users.js";
import aiRoutes from "./routes/ai.js";

// .env load karo — SABSE PEHLE
dotenv.config();

// Database connect karo
connectDB();

const app = express();

// ── Security Middleware ──────────────────────────────────────────
// helmet: 14 common web attacks se protection
app.use(helmet());

// cors: React app ko backend se baat karne deta hai
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  }),
);

// JSON data parse karna (bina iske req.body undefined hoga)
app.use(express.json({ limit: "10mb" }));

// Rate limiter: 15 minutes mein max 100 requests per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Bahut zyada requests. 15 minute baad try karo." },
});
app.use("/api/", limiter);

// ── Routes ──────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/users", userRoutes);
app.use("/api/ai", aiRoutes);

// Health check — browser mein http://localhost:5000/health kholo
app.get("/health", (req, res) => {
  res.json({
    status: "HelpdeskAI running ✅",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
  });
});

// 404 handler — koi route nahi mila
app.use((req, res) => {
  res.status(404).json({ message: "Route nahi mila" });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ message: "Server error. Admin se contact karo." });
});

// ── Server Start ─────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server: http://localhost:${PORT}`);
  console.log(`📊 Health: http://localhost:${PORT}/health`);
});
