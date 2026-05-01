import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Company from "../models/Company.js";
import User from "../models/User.js";
import protect from "../middleware/auth.js";

const router = express.Router();

// JWT token banao — user ki info store karta hai
const createToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      companyId: user.companyId,
      role: user.role,
      name: user.name,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
};

// ── POST /api/auth/signup ─────────────────────────────────────────
// Company + pehla admin user ek saath banata hai
router.post("/signup", async (req, res) => {
  try {
    const { companyName, name, email, password } = req.body;

    if (!companyName || !name || !email || !password) {
      return res.status(400).json({ message: "Saare fields zaroori hain" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password kam se kam 6 characters ka hona chahiye" });
    }

    // Email already registered hai?
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res
        .status(400)
        .json({ message: "Yeh email pehle se registered hai" });
    }

    // Company banao
    const company = await Company.create({
      name: companyName.trim(),
      email: email.toLowerCase(),
    });

    // Password hash karo (kabhi plain text mat store karo)
    const hashedPassword = await bcrypt.hash(password, 12);

    // Admin user banao
    const user = await User.create({
      companyId: company._id,
      name: name.trim(),
      email: email.toLowerCase(),
      password: hashedPassword,
      role: "admin",
    });

    const token = createToken(user);

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyId: company._id,
      },
      company: {
        id: company._id,
        name: company.name,
      },
    });
  } catch (error) {
    console.error("Signup error:", error);
    if (error.code === 11000) {
      return res
        .status(400)
        .json({ message: "Yeh email pehle se use ho rahi hai" });
    }
    res.status(500).json({ message: "Server error. Dobara try karo." });
  }
});

// ── POST /api/auth/login ──────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email aur password dono zaroori hain" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    // Vague error — attacker ko mat batao ki email exist karta hai ya nahi
    if (!user || !user.isActive) {
      return res.status(400).json({ message: "Email ya password galat hai" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Email ya password galat hai" });
    }

    const token = createToken(user);

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server error. Dobara try karo." });
  }
});

// ── GET /api/auth/me ──────────────────────────────────────────────
// Page refresh pe user info wapas laana
router.get("/me", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("-password");
    if (!user) return res.status(404).json({ message: "User nahi mila" });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
