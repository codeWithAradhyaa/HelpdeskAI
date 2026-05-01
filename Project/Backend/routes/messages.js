import express from "express";
import mongoose from "mongoose";
import Message from "../models/Message.js";
import Ticket from "../models/Ticket.js";
import protect from "../middleware/auth.js";

const router = express.Router();

// ── GET /api/messages/:ticketId ───────────────────────────────────
router.get("/:ticketId", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.ticketId)) {
      return res.status(400).json({ message: "Invalid ticket ID" });
    }

    const messages = await Message.find({
      ticketId: req.params.ticketId,
      companyId: req.user.companyId,
    }).sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ── POST /api/messages ────────────────────────────────────────────
// Agent message bhejta hai
router.post("/", protect, async (req, res) => {
  try {
    const { ticketId, content } = req.body;

    if (!ticketId || !content?.trim()) {
      return res
        .status(400)
        .json({ message: "ticketId aur content zaroori hain" });
    }

    // Verify ticket is company's
    const ticket = await Ticket.findOne({
      _id: ticketId,
      companyId: req.user.companyId,
    });

    if (!ticket) {
      return res.status(404).json({ message: "Ticket nahi mila" });
    }

    const message = await Message.create({
      ticketId,
      companyId: req.user.companyId,
      sender: "agent",
      senderName: req.user.name,
      content: content.trim(),
    });

    // Agent ne reply kiya → status in-progress
    if (ticket.status === "open") {
      await Ticket.findByIdAndUpdate(ticketId, { status: "in-progress" });
    }

    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ── POST /api/messages/customer ───────────────────────────────────
// Customer message — auth nahi chahiye
router.post("/customer", async (req, res) => {
  try {
    const { ticketId, companyId, customerName, content } = req.body;

    if (!ticketId || !companyId || !customerName || !content?.trim()) {
      return res.status(400).json({ message: "Saari fields zaroori hain" });
    }

    // Security: verify ticket exists aur sahi companyId hai
    const ticket = await Ticket.findOne({ _id: ticketId, companyId });
    if (!ticket) {
      return res.status(404).json({ message: "Ticket nahi mila" });
    }

    const message = await Message.create({
      ticketId,
      companyId,
      sender: "customer",
      senderName: customerName.trim(),
      content: content.trim(),
    });

    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
