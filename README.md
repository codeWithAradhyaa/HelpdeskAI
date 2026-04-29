# HelpdeskAI — AI-Powered Multi-Tenant Customer Support Platform

> **Hackathon Edition | 2-Day Build | 2-Person Team**

---

## 📖 Overview

HelpdeskAI is a platform where any business (clothing store, SaaS startup, clinic) can sign up, add their support team, and start handling customer problems — with AI doing most of the heavy lifting.

### The Problem It Solves

- Small businesses lose customers due to slow replies
- Support messages scattered across WhatsApp, Email, Instagram DMs
- No system — tickets fall through the cracks
- Hiring dedicated support team is too expensive
- Tools like Zendesk cost ₹8,000–₹40,000/month and are too complex

**HelpdeskAI fixes this** — free to start, AI-powered from day one.

---

## 🏗️ Project Structure

```
Hackathon_project/
├── Guides/
│   ├── AI-Support-Platform-Guide.md    # Complete    build guide
│   ├── HelpdeskAI_new.pdf              # Project requirements
│   └── HelpdeskAI_new.pptx             # Presentation slides
└── Project/
    └── (Web app code will go here)
```

---

## 👥 User Roles

| Role              | Description                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Customer**      | Opens chat bubble on business website, types problem → AI tries to answer. If AI can't, a human agent takes over. |
| **Support Agent** | Logs in, sees assigned tickets, uses "AI Suggest Reply" to review and send responses.                             |
| **Admin**         | Manages all tickets, adds/removes agents, views stats, toggles AI features.                                       |

---

## 🛠️ Tech Stack

- **Frontend**: React (with Vite)
- **Backend**: Node.js + Express
- **Database**: MongoDB (with Mongoose)
- **AI Integration**: OpenAI GPT API
- **Authentication**: JWT-based auth

> See the complete guide in `Guides/AI-Support-Platform-Guide.md` for detailed tech stack information.

---

## 🚀 Getting Started

### Prerequisites

- Node.js (v18+)
- MongoDB (local or Atlas)
- OpenAI API key

### Setup Instructions

1. **Clone the repository**
2. **Navigate to Project folder**
3. **Install dependencies**

   ```bash
   # Backend
   cd server
   npm install

   # Frontend
   cd client
   npm install
   ```

4. **Configure environment variables**
   - Create `.env` files with MongoDB URI and OpenAI API key
5. **Start development servers**

   ```bash
   # Backend (port 5000)
   npm run dev

   # Frontend (port 5173)
   npm run dev
   ```

---

## 📋 Resources

| File                                                                | Description                       |
| ------------------------------------------------------------------- | --------------------------------- |
| [AI-Support-Platform-Guide.md](Guides/AI-Support-Platform-Guide.md) | Complete step-by-step build guide |
| [HelpdeskAI_new.pdf](Guides/HelpdeskAI_new.pdf)                     | Project requirements document     |
| [HelpdeskAI_new.pptx](Guides/HelpdeskAI_new.pptx)                   | Presentation slides               |

---

## 📅 Hackathon Timeline

### Day 1

- **Person A**: Backend Foundation (Express setup, MongoDB models, Auth routes)
- **Person B**: Frontend Foundation (React setup, Routing, Auth pages)

### Day 2

- **Person A**: AI + Advanced Backend (OpenAI integration, Smart routing)
- **Person B**: Core UI Pages (Dashboard, Ticket management, Chat UI)

---

## ✅ Requirements Checklist

- [ ] Multi-tenant architecture (businesses can sign up)
- [ ] Customer chat interface (no login required)
- [ ] Agent dashboard with ticket management
- [ ] Admin panel for team management
- [ ] AI-powered auto-replies using company FAQ
- [ ] Ticket classification and auto-routing
- [ ] AI suggestion reply for agents
- [ ] Basic analytics/stats

---

---

**Built with ❤️ for the Hackathon**
