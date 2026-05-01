import express from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import protect from "../middleware/auth.js";
import Company from "../models/Company.js";
import Ticket from "../models/Ticket.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import mongoose from "mongoose";

const router = express.Router();

// Gemini client initialize karo
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const geminiModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// Helper: Gemini ko call karo
const callGemini = async (prompt) => {
  const result = await geminiModel.generateContent(prompt);
  return result.response.text();
};

// Helper: JSON safely parse karo (Gemini kabhi kabhi markdown wrap karta hai)
const parseJSON = (text) => {
  const cleaned = text
    .replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();
  return JSON.parse(cleaned);
};

// ── AI FEATURE 1: Ticket Classify ─────────────────────────────────
router.post("/classify", protect, async (req, res) => {
  try {
    const { subject, firstMessage } = req.body;

    const prompt = `Tum ek customer support ticket classifier ho.
Neeche diya ticket classify karo aur SIRF valid JSON mein respond karo. Koi extra text nahi.

Subject: "${subject}"
Message: "${firstMessage}"

JSON format exactly yeh ho:
{"category": "Billing", "priority": "medium"}

Category options: Billing, Shipping, Technical, Complaint, General
Category guide:
- Billing: payment, invoice, refund, subscription, charge
- Shipping: delivery, tracking, order, package
- Technical: bug, error, kaam nahi kar raha, app crash
- Complaint: gusse wala customer, buri experience
- General: baki sab

Priority options: low, medium, high, urgent
Priority guide:
- urgent: bahut gusse wala, legal threat, system completely down
- high: significant problem, customer block ho gaya
- medium: normal problem
- low: chhota sawal, curiosity`;

    const result = await callGemini(prompt);
    const parsed = parseJSON(result);

    const validCategories = [
      "Billing",
      "Shipping",
      "Technical",
      "Complaint",
      "General",
    ];
    const validPriorities = ["low", "medium", "high", "urgent"];

    res.json({
      category: validCategories.includes(parsed.category)
        ? parsed.category
        : "General",
      priority: validPriorities.includes(parsed.priority)
        ? parsed.priority
        : "medium",
    });
  } catch (error) {
    console.error("Classify error:", error.message);
    // AI fail ho jaye toh safe defaults do — ticket creation break mat karo
    res.json({ category: "General", priority: "medium" });
  }
});

// ── AI FEATURE 2: Suggest Reply ───────────────────────────────────
router.post("/suggest-reply", protect, async (req, res) => {
  try {
    const { ticketId } = req.body;

    const ticket = await Ticket.findOne({
      _id: ticketId,
      companyId: req.user.companyId,
    });

    if (!ticket) {
      return res.status(404).json({ message: "Ticket nahi mila" });
    }

    const messages = await Message.find({ ticketId })
      .sort({ createdAt: 1 })
      .limit(15);

    const conversationText = messages
      .map((m) => {
        const role = m.sender === "customer" ? "CUSTOMER" : "AGENT";
        return `${role}: ${m.content}`;
      })
      .join("\n");

    const prompt = `Tum ek professional, empathetic customer support agent ho.

Writing style:
- Friendly lekin professional tone
- Clear aur concise (2-4 sentences max)
- Pehle customer ki problem acknowledge karo
- Concrete next step ya solution do
- Kabhi "Certainly!", "Of course!", "Absolutely!" mat bolo
- Specific details (order numbers, dates) kabhi mat banao
- Agar specific info nahi hai toh bolo "main check karta/karti hun"

Ticket Info: Category: ${ticket.category} | Priority: ${ticket.priority}

Conversation History:
---
${conversationText}
---

Customer ke LAST message ka reply likho. SIRF reply text likho — koi preamble nahi, koi quotes nahi.`;

    const reply = await callGemini(prompt);
    res.json({ reply: reply.trim() });
  } catch (error) {
    console.error("Suggest reply error:", error.message);
    res
      .status(500)
      .json({ message: "AI reply generate nahi ho saka. Dobara try karo." });
  }
});

// ── AI FEATURE 3: FAQ Auto-Answer ────────────────────────────────
// Customer ka first message → FAQ se check karo
// Auth nahi chahiye (customer directly call karta hai)
router.post("/faq-check", async (req, res) => {
  try {
    const { companyId, customerMessage } = req.body;

    if (!companyId || !customerMessage) {
      return res.json({ answered: false });
    }

    const company = await Company.findById(companyId);

    if (
      !company ||
      !company.settings.aiEnabled ||
      !company.settings.faqList ||
      company.settings.faqList.length === 0
    ) {
      return res.json({ answered: false });
    }

    const faqText = company.settings.faqList
      .map(
        (f, i) => `${i + 1}. Question: ${f.question}\n   Answer: ${f.answer}`,
      )
      .join("\n\n");

    const prompt = `Tum ek customer support assistant ho. Neeche FAQs hain.

IMPORTANT RULES:
1. SIRF FAQ mein se answer do
2. Agar customer ka sawal FAQs mein clearly answer nahi hai → exactly yeh likho: NEEDS_HUMAN
3. Koi bhi information mat banao jo FAQs mein nahi hai
4. Agar answer karo toh friendly aur helpful raho

Company FAQs:
${faqText}

Customer Message: "${customerMessage}"

Kya yeh FAQs se answer ho sakta hai? Agar haan toh answer likho. Agar nahi toh exactly likho: NEEDS_HUMAN`;

    const result = await callGemini(prompt);
    const trimmed = result.trim();

    if (trimmed.toUpperCase().includes("NEEDS_HUMAN")) {
      res.json({ answered: false });
    } else {
      res.json({ answered: true, reply: trimmed });
    }
  } catch (error) {
    console.error("FAQ check error:", error.message);
    // Error pe hamesha human agent ko route karo
    res.json({ answered: false });
  }
});

// ── INTERNAL: Auto-Classify + Route ───────────────────────────────
// Ticket creation ke baad background mein chalta hai
export const classifyAndRouteTicket = async (
  ticketId,
  subject,
  firstMessage,
  companyId,
) => {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `Customer support ticket classify karo. SIRF JSON respond karo, koi text nahi:

Subject: "${subject}"
Message: "${firstMessage}"

JSON: {"category": "Billing|Shipping|Technical|Complaint|General", "priority": "low|medium|high|urgent"}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const parsed = parseJSON(text);

    const category = parsed.category || "General";
    const priority = parsed.priority || "medium";

    // Best agent dhundho
    let assignedTo = null;
    const companyObjId = new mongoose.Types.ObjectId(companyId);

    if (
      priority === "urgent" ||
      priority === "high" ||
      category === "Billing" ||
      category === "Complaint"
    ) {
      // High priority → admin ko assign
      const admin = await User.findOne({
        companyId: companyObjId,
        role: "admin",
        isActive: true,
      });
      assignedTo = admin?._id || null;
    } else {
      // Normal → least busy agent ko assign
      const agents = await User.find({
        companyId: companyObjId,
        role: "agent",
        isActive: true,
      });

      if (agents.length > 0) {
        const loads = await Promise.all(
          agents.map(async (agent) => ({
            id: agent._id,
            count: await Ticket.countDocuments({
              assignedTo: agent._id,
              status: { $in: ["open", "in-progress"] },
            }),
          })),
        );

        loads.sort((a, b) => a.count - b.count);
        assignedTo = loads[0].id;
      } else {
        // Koi agent nahi → admin ko
        const admin = await User.findOne({
          companyId: companyObjId,
          role: "admin",
          isActive: true,
        });
        assignedTo = admin?._id || null;
      }
    }

    await Ticket.findByIdAndUpdate(ticketId, {
      category,
      priority,
      assignedTo,
    });
    console.log(
      `✅ Ticket ${ticketId} classified: ${category}/${priority}, assigned: ${assignedTo}`,
    );
  } catch (error) {
    console.error("❌ classifyAndRouteTicket error:", error.message);
    // Silent fail — ticket already bana hai
  }
};

export default router;
