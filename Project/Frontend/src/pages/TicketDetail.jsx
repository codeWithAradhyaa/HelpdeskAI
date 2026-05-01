import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../api/axios";
import { StatusBadge, PriorityDot } from "../components/StatusBadge";
import LoadingSpinner from "../components/LoadingSpinner";

const messageBubble = {
  customer: "bg-slate-100 text-slate-900 self-start",
  agent: "bg-blue-600 text-white self-end",
  ai: "bg-violet-100 text-violet-900 border border-violet-200 self-start",
};

export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef(null);

  const [replyText, setReplyText] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const { data: ticket, isLoading: ticketLoading } = useQuery({
    queryKey: ["ticket", id],
    queryFn: async () => {
      const { data } = await api.get(`/tickets/${id}`);
      return data;
    },
  });

  const { data: messages = [], isLoading: msgsLoading } = useQuery({
    queryKey: ["messages", id],
    queryFn: async () => {
      const { data } = await api.get(`/messages/${id}`);
      return data;
    },
    refetchInterval: 10000, // Har 10 second refresh
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMutation = useMutation({
    mutationFn: (content) => api.post("/messages", { ticketId: id, content }),
    onSuccess: () => {
      queryClient.invalidateQueries(["messages", id]);
      queryClient.invalidateQueries(["ticket", id]);
      setReplyText("");
      setAiSuggestion("");
    },
    onError: (err) => {
      alert(err.response?.data?.message || "Reply send nahi ho saka");
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status) => api.patch(`/tickets/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries(["ticket", id]);
      queryClient.invalidateQueries(["tickets"]);
    },
  });

  const handleAISuggest = async () => {
    setAiLoading(true);
    try {
      const { data } = await api.post("/ai/suggest-reply", { ticketId: id });
      setAiSuggestion(data.reply);
      setReplyText(data.reply);
    } catch (err) {
      alert(
        err.response?.data?.message ||
          "AI suggest nahi kar saka. Dobara try karo.",
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    sendMutation.mutate(replyText.trim());
  };

  if (ticketLoading)
    return <LoadingSpinner text="Ticket load ho raha hai..." />;
  if (!ticket)
    return (
      <div className="text-center py-16">
        <p className="text-slate-400">Ticket nahi mila</p>
        <button
          onClick={() => navigate("/tickets")}
          className="text-blue-600 text-sm mt-2 hover:underline"
        >
          ← Wapas jao
        </button>
      </div>
    );

  return (
    <div className="max-w-2xl mx-auto">
      {/* Back */}
      <button
        onClick={() => navigate("/tickets")}
        className="text-slate-400 hover:text-slate-700 text-sm mb-5 flex items-center gap-1 transition"
      >
        ← Tickets pe wapas
      </button>

      {/* Ticket Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-4">
        <div className="flex items-start gap-4">
          <PriorityDot priority={ticket.priority} />
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold text-slate-900 leading-tight">
              {ticket.subject}
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              {ticket.customerName}
              {ticket.customerEmail && ` · ${ticket.customerEmail}`}
            </p>
            {ticket.assignedTo && (
              <p className="text-slate-400 text-xs mt-1">
                Assigned: {ticket.assignedTo.name}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <StatusBadge
              value={ticket.category}
              type="category"
            />
            <StatusBadge
              value={ticket.status}
              type="status"
            />
          </div>
        </div>

        {/* Status Buttons */}
        <div className="flex gap-2 mt-5 pt-5 border-t border-slate-100">
          {["open", "in-progress", "resolved", "closed"].map((s) => (
            <button
              key={s}
              onClick={() => statusMutation.mutate(s)}
              disabled={ticket.status === s || statusMutation.isPending}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium border transition
                ${
                  ticket.status === s
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-50"
                }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div className="bg-white rounded-2xl border border-slate-200 mb-4 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
          <h2 className="text-sm font-semibold text-slate-700">
            Conversation ({messages.length} messages)
          </h2>
        </div>

        <div className="p-4 flex flex-col gap-3 max-h-96 overflow-y-auto">
          {msgsLoading ? (
            <div className="text-slate-400 text-sm text-center py-8">
              Messages load ho rahe hain...
            </div>
          ) : messages.length === 0 ? (
            <div className="text-slate-400 text-sm text-center py-8">
              Koi message nahi hai abhi
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg._id}
                className={`flex ${msg.sender === "agent" ? "justify-end" : "justify-start"}`}
              >
                <div className="max-w-sm">
                  <p className="text-xs text-slate-400 mb-1 px-1">
                    {msg.senderName}
                    {msg.sender === "ai" && " 🤖 AI"}
                  </p>
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${messageBubble[msg.sender]}`}
                  >
                    {msg.content}
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Reply Box */}
      {ticket.status !== "resolved" && ticket.status !== "closed" ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          {/* AI Suggestion Preview */}
          {aiSuggestion && (
            <div className="bg-violet-50 border border-violet-200 rounded-xl p-4 mb-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-violet-600">
                  ✨ AI Suggestion
                </p>
                <button
                  onClick={() => setAiSuggestion("")}
                  className="text-violet-400 hover:text-violet-600 text-xs"
                >
                  Dismiss
                </button>
              </div>
              <p className="text-sm text-violet-900 leading-relaxed">
                {aiSuggestion}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between mb-3">
            <label className="text-sm font-semibold text-slate-700">
              Reply Likho
            </label>
            <button
              onClick={handleAISuggest}
              disabled={aiLoading}
              className="flex items-center gap-2 bg-violet-50 hover:bg-violet-100 disabled:opacity-60
                         text-violet-700 text-xs font-semibold px-4 py-2 rounded-xl border border-violet-200 transition"
            >
              {aiLoading ? (
                <>
                  <span className="w-3 h-3 border border-violet-400 border-t-transparent rounded-full animate-spin" />{" "}
                  Thinking...
                </>
              ) : (
                "✨ AI Suggest Reply"
              )}
            </button>
          </div>

          <form onSubmit={handleSend}>
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Customer ko reply likho, ya AI suggestion use karo..."
              rows={4}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm
                         focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none mb-3"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!replyText.trim() || sendMutation.isPending}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed
                           text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition"
              >
                {sendMutation.isPending ? "Bhejna..." : "Send Reply →"}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-5 text-center">
          <p className="text-green-700 font-semibold text-sm">
            ✅ Yeh ticket {ticket.status} hai
          </p>
          <button
            onClick={() => statusMutation.mutate("open")}
            className="text-green-600 text-xs hover:underline mt-1"
          >
            Reopen karo
          </button>
        </div>
      )}
    </div>
  );
}
