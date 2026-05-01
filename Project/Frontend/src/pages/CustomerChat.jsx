import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";

export default function CustomerChat() {
  const { companyId } = useParams();
  const [step, setStep] = useState("form");
  const [customerInfo, setCustomerInfo] = useState({ name: "", email: "" });
  const [message, setMessage] = useState("");
  const [ticketId, setTicketId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);

  const API_URL = import.meta.env.VITE_API_URL;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Har 5 second mein agent ke replies check karo (polling)
  useEffect(() => {
    if (step !== "chat" || !ticketId) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/messages/${ticketId}`, {
          headers: { "Content-Type": "application/json" },
        });

        if (res.ok) {
          const data = await res.json();
          if (data.length > messages.length) {
            setMessages(
              data.map((m) => ({
                sender: m.sender,
                content: m.content,
                senderName: m.senderName,
                _id: m._id,
              })),
            );
          }
        }
      } catch (e) {
        e;
        // Polling fail hona ok hai — silently ignore
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [step, ticketId, messages.length, API_URL]);

  const startChat = async (e) => {
    e.preventDefault();
    if (!customerInfo.name.trim() || !message.trim()) return;

    setLoading(true);
    setError("");

    try {
      // Step 1: FAQ check
      const faqRes = await fetch(`${API_URL}/ai/faq-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, customerMessage: message }),
      });
      const faqData = await faqRes.json();

      if (faqData.answered) {
        setMessages([
          {
            sender: "customer",
            content: message,
            senderName: customerInfo.name,
          },
          { sender: "ai", content: faqData.reply, senderName: "AI Assistant" },
        ]);
        setStep("chat");
        setMessage("");
        setLoading(false);
        return;
      }

      // Step 2: Ticket banao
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

      if (!ticketRes.ok) throw new Error("Ticket create nahi hua");
      const ticket = await ticketRes.json();
      setTicketId(ticket._id);

      // Step 3: First message save karo
      await fetch(`${API_URL}/messages/customer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: ticket._id,
          companyId,
          customerName: customerInfo.name.trim(),
          content: message,
        }),
      });

      setMessages([
        { sender: "customer", content: message, senderName: customerInfo.name },
        {
          sender: "ai",
          content:
            "🙏 Shukriya reach out karne ke liye! Ek support agent aapko jald hi reply karega. Tawaqiyaan ka shukriya.",
          senderName: "HelpdeskAI",
        },
      ]);
      setStep("chat");
      setMessage("");
    } catch (err) {
      err;
      setError("Kuch galat ho gaya. Dobara try karo.");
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
      await fetch(`${API_URL}/messages/customer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId,
          companyId,
          customerName: customerInfo.name.trim(),
          content: sentMessage,
        }),
      });
    } catch {
      // Message UI mein dikh chuka hai — backend error silently handle
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100">
        {/* Header */}
        <div className="bg-linear-to-r from-blue-600 to-blue-700 text-white p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center text-lg">
              💬
            </div>
            <div>
              <p className="font-bold text-sm">Support Chat</p>
              <div className="flex items-center gap-1 mt-0.5">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <p className="text-blue-100 text-xs">
                  Online — typically reply within minutes
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Form Step */}
        {step === "form" && (
          <form
            onSubmit={startChat}
            className="p-5 space-y-4"
          >
            <p className="text-slate-600 text-sm">
              Apna naam aur samasya batao. Hum madad karenge! 🙂
            </p>

            {error && (
              <div className="bg-red-50 text-red-600 text-sm px-3 py-2 rounded-xl">
                {error}
              </div>
            )}

            <input
              type="text"
              placeholder="Aapka naam *"
              value={customerInfo.name}
              onChange={(e) =>
                setCustomerInfo({ ...customerInfo, name: e.target.value })
              }
              required
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={customerInfo.email}
              onChange={(e) =>
                setCustomerInfo({ ...customerInfo, email: e.target.value })
              }
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
            />
            <textarea
              placeholder="Aapki samasya kya hai? *"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              rows={3}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none bg-slate-50"
            />
            <button
              type="submit"
              disabled={loading || !customerInfo.name.trim() || !message.trim()}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed
                         text-white font-semibold py-3 rounded-xl text-sm transition shadow-md"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Connect ho raha hai...
                </span>
              ) : (
                "Chat Shuru Karo →"
              )}
            </button>
          </form>
        )}

        {/* Chat Step */}
        {step === "chat" && (
          <div
            className="flex flex-col"
            style={{ height: "420px" }}
          >
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
              {messages.map((msg, i) => (
                <div
                  key={msg._id || i}
                  className={`flex ${msg.sender === "customer" ? "justify-end" : "justify-start"}`}
                >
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
                          : "bg-white text-slate-900 border border-slate-200 rounded-bl-sm"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={sendMessage}
              className="border-t border-slate-100 p-3 flex gap-2 bg-white"
            >
              <input
                type="text"
                placeholder="Message likho..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={!message.trim()}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white px-4 py-2 rounded-xl text-sm font-semibold transition"
              >
                Send
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
