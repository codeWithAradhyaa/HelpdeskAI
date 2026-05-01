import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { useTheme } from "../context/theme";

const getSessionKey = (companyId) => `helpdesk_customer_session_${companyId}`;

export default function CustomerChat() {
  const { companyId } = useParams();
  const { isMidnight, toggleTheme } = useTheme();
  const [step, setStep] = useState("form");
  const [customerInfo, setCustomerInfo] = useState({ name: "", email: "" });
  const [message, setMessage] = useState("");
  const [ticketId, setTicketId] = useState(null);
  const [guestToken, setGuestToken] = useState("");
  const [messages, setMessages] = useState([]);
  const [lastMessageId, setLastMessageId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);

  const API_URL = import.meta.env.VITE_API_URL;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Restore customer session from local storage after reload.
  useEffect(() => {
    if (!companyId) return;

    const restoreSession = async () => {
      try {
        const rawSession = localStorage.getItem(getSessionKey(companyId));
        if (!rawSession) return;
        const session = JSON.parse(rawSession);

        if (!session?.ticketId || !session?.guestToken) return;

        const sessionRes = await fetch(
          `${API_URL}/tickets/customer/session/${session.ticketId}?guestToken=${session.guestToken}`,
        );
        if (!sessionRes.ok) {
          localStorage.removeItem(getSessionKey(companyId));
          return;
        }

        setCustomerInfo({
          name: session.customerName || "",
          email: session.customerEmail || "",
        });
        setTicketId(session.ticketId);
        setGuestToken(session.guestToken);
        setStep("chat");
      } catch {
        localStorage.removeItem(getSessionKey(companyId));
      }
    };

    restoreSession();
  }, [companyId, API_URL]);

  // Fast incremental sync for near real-time agent/customer updates.
  useEffect(() => {
    if (step !== "chat" || !ticketId || !guestToken) return;

    const syncMessages = async () => {
      try {
        const params = new URLSearchParams({ guestToken });
        if (lastMessageId) params.set("after", lastMessageId);
        const res = await fetch(
          `${API_URL}/messages/customer/${ticketId}?${params}`,
        );

        if (!res.ok) return;
        const data = await res.json();
        if (data.length === 0) return;

        const normalized = data.map((m) => ({
          sender: m.sender,
          content: m.content,
          senderName: m.senderName,
          _id: m._id,
        }));

        setMessages((prev) => {
          const existing = new Set(prev.map((msg) => msg._id));
          const next = [...prev];
          normalized.forEach((msg) => {
            if (!existing.has(msg._id)) next.push(msg);
          });
          return next;
        });
        const last = normalized[normalized.length - 1];
        if (last?._id) {
          setLastMessageId(last._id);
        }
      } catch (e) {
        e;
        // Ignore temporary network failures.
      }
    };

    syncMessages();
    const interval = setInterval(syncMessages, 1200);

    return () => clearInterval(interval);
  }, [step, ticketId, guestToken, lastMessageId, API_URL]);

  const startChat = async (e) => {
    e.preventDefault();
    if (!customerInfo.name.trim() || !message.trim()) return;

    setLoading(true);
    setError("");

    try {
      let faqReply = "";

      // Step 1: FAQ check
      const faqRes = await fetch(`${API_URL}/ai/faq-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, customerMessage: message }),
      });
      const faqData = await faqRes.json();
      if (faqData.answered && faqData.reply) faqReply = faqData.reply;

      // Step 2: Create ticket
      const ticketRes = await fetch(`${API_URL}/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          customerName: customerInfo.name.trim(),
          customerEmail: customerInfo.email.trim(),
          subject: message.substring(0, 80),
          firstMessage: message,
        }),
      });

      if (!ticketRes.ok) throw new Error("Ticket could not be created.");
      const ticket = await ticketRes.json();
      setTicketId(ticket._id);
      setGuestToken(ticket.guestToken);

      // Save customer session for reload persistence.
      localStorage.setItem(
        getSessionKey(companyId),
        JSON.stringify({
          ticketId: ticket._id,
          guestToken: ticket.guestToken,
          customerName: customerInfo.name.trim(),
          customerEmail: customerInfo.email.trim(),
        }),
      );

      // Step 3: Persist first message
      const firstMessageRes = await fetch(`${API_URL}/messages/customer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: ticket._id,
          companyId,
          customerName: customerInfo.name.trim(),
          content: message,
          guestToken: ticket.guestToken,
        }),
      });
      const firstMessageData = firstMessageRes.ok
        ? await firstMessageRes.json()
        : null;

      let aiReplyContent = faqReply;
      let aiMessageData = null;
      if (!aiReplyContent) {
        aiReplyContent =
          "Thanks for your message. A support specialist will jump in shortly.";
      }

      const aiMessageRes = await fetch(`${API_URL}/messages/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: ticket._id,
          companyId,
          content: aiReplyContent,
          guestToken: ticket.guestToken,
          senderName: "HelpdeskAI",
        }),
      });
      if (aiMessageRes.ok) {
        aiMessageData = await aiMessageRes.json();
      }

      const initialMessages = [
        {
          sender: "customer",
          content: message,
          senderName: customerInfo.name,
          _id: firstMessageData?._id,
        },
        {
          sender: "ai",
          content: aiReplyContent,
          senderName: "HelpdeskAI",
          _id: aiMessageData?._id,
        },
      ];
      setMessages(initialMessages);
      const lastKnownId = aiMessageData?._id || firstMessageData?._id;
      if (lastKnownId) setLastMessageId(lastKnownId);
      setStep("chat");
      setMessage("");
    } catch (err) {
      err;
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!message.trim() || !ticketId) return;

    const newMsg = {
      sender: "customer",
      content: message,
      senderName: customerInfo.name,
    };
    setMessages((prev) => [...prev, newMsg]);
    const sentMessage = message;
    setMessage("");

    try {
      const sendRes = await fetch(`${API_URL}/messages/customer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId,
          companyId,
          customerName: customerInfo.name.trim(),
          content: sentMessage,
          guestToken,
        }),
      });
      if (sendRes.ok) {
        const saved = await sendRes.json();
        setMessages((prev) =>
          prev.map((m, idx) =>
            idx === prev.length - 1 && !m._id ? { ...m, _id: saved._id } : m,
          ),
        );
        setLastMessageId(saved._id);
      }
    } catch {
      // Message is already shown in UI.
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md app-card rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-linear-to-r from-indigo-600/90 to-blue-500/90 text-white p-5 border-b border-white/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center text-lg">
              💬
            </div>
            <div>
              <p className="font-bold text-sm">Support Chat</p>
              <div className="flex items-center gap-1 mt-0.5">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <p className="text-blue-100 text-xs">
                  Online support, typically replies in minutes
                </p>
              </div>
            </div>
            <button
              onClick={toggleTheme}
              className="ml-auto text-xs px-2 py-1 rounded-md bg-white/20 hover:bg-white/30"
              type="button">
              {isMidnight ? "Light" : "Midnight"}
            </button>
          </div>
        </div>

        {/* Form Step */}
        {step === "form" && (
          <form
            onSubmit={startChat}
            className="p-5 space-y-4">
            <p className="text-(--text-muted) text-sm">
              Share your name and issue. We are here to help.
            </p>

            {error && (
              <div className="bg-red-50 text-red-600 text-sm px-3 py-2 rounded-xl">
                {error}
              </div>
            )}

            <input
              type="text"
              placeholder="Your name *"
              value={customerInfo.name}
              onChange={(e) =>
                setCustomerInfo({ ...customerInfo, name: e.target.value })
              }
              required
              className="w-full border border-white/20 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white/10 text-(--text-main)"
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={customerInfo.email}
              onChange={(e) =>
                setCustomerInfo({ ...customerInfo, email: e.target.value })
              }
              className="w-full border border-white/20 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white/10 text-(--text-main)"
            />
            <textarea
              placeholder="How can we help you? *"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              rows={3}
              className="w-full border border-white/20 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none bg-white/10 text-(--text-main)"
            />
            <button
              type="submit"
              disabled={loading || !customerInfo.name.trim() || !message.trim()}
              className="w-full app-btn-primary disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl text-sm transition shadow-md">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Connecting...
                </span>
              ) : (
                "Start Chat →"
              )}
            </button>
          </form>
        )}

        {/* Chat Step */}
        {step === "chat" && (
          <div
            className="flex flex-col"
            style={{ height: "420px" }}>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-black/10">
              {messages.map((msg, i) => (
                <div
                  key={msg._id || i}
                  className={`flex ${msg.sender === "customer" ? "justify-end" : "justify-start"}`}>
                  <div className="max-w-xs">
                    {msg.sender !== "customer" && (
                      <p className="text-xs text-slate-400 mb-1 px-1">
                        {msg.senderName}
                      </p>
                    )}
                    <div
                      className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        msg.sender === "customer"
                          ? "bg-blue-600 text-white rounded-br-sm"
                          : "app-card-soft rounded-bl-sm"
                      }`}>
                      {msg.content}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={sendMessage}
              className="border-t border-white/15 p-3 flex gap-2 bg-black/5">
              <input
                type="text"
                placeholder="Write a message..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="flex-1 border border-white/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white/10 text-(--text-main)"
              />
              <button
                type="submit"
                disabled={!message.trim()}
                className="app-btn-primary disabled:opacity-60 text-white px-4 py-2 rounded-xl text-sm font-semibold transition">
                Send
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
