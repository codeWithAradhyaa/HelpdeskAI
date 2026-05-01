import express from "express";
import mongoose from "mongoose";
import Ticket from "../models/Ticket.js";
import User from "../models/User.js";
import protect from "../middleware/auth.js";
import roleCheck from "../middleware/roleCheck.js";
import { classifyAndRouteTicket } from "./ai.js";

const router = express.Router();

// ── GET /api/tickets ──────────────────────────────────────────────
router.get("/", protect, async (req, res) => {
  try {
    const filter = { companyId: req.user.companyId };

    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.priority) filter.priority = req.query.priority;

    // Agents sirf apne tickets dekhte hain
    if (req.user.role === "agent") {
      filter.assignedTo = new mongoose.Types.ObjectId(req.user.userId);
    }

    const tickets = await Ticket.find(filter)
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 })
      .limit(100); // Performance ke liye limit

    res.json(tickets);
  } catch (error) {
    console.error("Get tickets error:", error);
    res.status(500).json({ message: error.message });
  }
});

// ── POST /api/tickets ─────────────────────────────────────────────
// Customer chat widget se aata hai — auth nahi chahiye
router.post("/", async (req, res) => {
  try {
    const { companyId, customerName, customerEmail, subject, firstMessage } =
      req.body;

    if (!companyId || !customerName || !subject) {
      return res.status(400).json({
        message: "companyId, customerName, aur subject zaroori hain",
      });
    }

    const ticket = await Ticket.create({
      companyId,
      customerName: customerName.trim(),
      customerEmail: customerEmail?.toLowerCase()?.trim() || "",
      subject: subject.trim(),
    });

    // AI background mein classify kare — customer ko wait na karwao
    if (firstMessage) {
      setImmediate(async () => {
        try {
          await classifyAndRouteTicket(
            ticket._id,
            subject,
            firstMessage,
            companyId,
          );
        } catch (err) {
          console.error("Auto-classify failed (non-fatal):", err.message);
        }
      });
    }

    res.status(201).json(ticket);
  } catch (error) {
    console.error("Create ticket error:", error);
    res.status(500).json({ message: error.message });
  }
});

// ── GET /api/tickets/:id ──────────────────────────────────────────
router.get("/:id", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid ticket ID" });
    }

    const ticket = await Ticket.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    }).populate("assignedTo", "name email");

    if (!ticket) {
      return res.status(404).json({ message: "Ticket nahi mila" });
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ── PATCH /api/tickets/:id ────────────────────────────────────────
router.patch("/:id", protect, async (req, res) => {
  try {
    // Kuch fields ko frontend se update nahi karne denge
    const allowedUpdates = ["status", "priority", "assignedTo", "category"];
    const updates = {};
    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const ticket = await Ticket.findOneAndUpdate(
      { _id: req.params.id, companyId: req.user.companyId },
      updates,
      { new: true, runValidators: true },
    ).populate("assignedTo", "name email");

    if (!ticket) {
      return res.status(404).json({ message: "Ticket nahi mila" });
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ── DELETE /api/tickets/:id ───────────────────────────────────────
router.delete("/:id", protect, roleCheck("admin"), async (req, res) => {
  try {
    const ticket = await Ticket.findOneAndDelete({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!ticket) {
      return res.status(404).json({ message: "Ticket nahi mila" });
    }

    res.json({ message: "Ticket delete ho gaya" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
