import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../api/axios";
import LoadingSpinner from "../components/LoadingSpinner";

export default function AdminPanel() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("stats");
  const [newAgent, setNewAgent] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [addError, setAddError] = useState("");
  const [newFaq, setNewFaq] = useState({ question: "", answer: "" });
  const [faqError, setFaqError] = useState("");

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["stats"],
    queryFn: async () => {
      const { data } = await api.get("/users/stats");
      return data;
    },
  });

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const { data } = await api.get("/users");
      return data;
    },
  });

  const { data: faqs = [], isLoading: faqsLoading } = useQuery({
    queryKey: ["faqs"],
    queryFn: async () => {
      const { data } = await api.get("/users/faqs");
      return data;
    },
  });

  const addAgentMutation = useMutation({
    mutationFn: (d) => api.post("/users", { ...d, role: "agent" }),
    onSuccess: () => {
      queryClient.invalidateQueries(["users"]);
      queryClient.invalidateQueries(["stats"]);
      setNewAgent({ name: "", email: "", password: "" });
      setAddError("");
    },
    onError: (e) =>
      setAddError(e.response?.data?.message || "Agent add nahi hua"),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/users/${id}`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries(["users"]),
  });

  const addFaqMutation = useMutation({
    mutationFn: (d) => api.post("/users/faqs", d),
    onSuccess: () => {
      queryClient.invalidateQueries(["faqs"]);
      setNewFaq({ question: "", answer: "" });
      setFaqError("");
    },
    onError: (e) =>
      setFaqError(e.response?.data?.message || "FAQ add nahi hua"),
  });

  const deleteFaqMutation = useMutation({
    mutationFn: (index) => api.delete(`/users/faqs/${index}`),
    onSuccess: () => queryClient.invalidateQueries(["faqs"]),
  });

  const statCards = stats
    ? [
        {
          label: "Total Tickets",
          value: stats.totalTickets,
          bg: "bg-blue-50",
          text: "text-blue-700",
        },
        {
          label: "Open",
          value: stats.openTickets,
          bg: "bg-yellow-50",
          text: "text-yellow-700",
        },
        {
          label: "In Progress",
          value: stats.inProgressTickets,
          bg: "bg-orange-50",
          text: "text-orange-700",
        },
        {
          label: "Resolved",
          value: stats.resolvedTickets,
          bg: "bg-green-50",
          text: "text-green-700",
        },
        {
          label: "Agents",
          value: stats.agentCount,
          bg: "bg-purple-50",
          text: "text-purple-700",
        },
        {
          label: "Aaj Ke Tickets",
          value: stats.recentTickets,
          bg: "bg-slate-50",
          text: "text-slate-700",
        },
      ]
    : [];

  const tabs = [
    { id: "stats", label: "📊 Stats" },
    { id: "team", label: "👥 Team" },
    { id: "faqs", label: "❓ FAQs" },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Admin Panel</h1>
        <p className="text-slate-500 text-sm mt-1">
          Team manage karo, stats dekho, FAQs set karo
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl mb-6 w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === tab.id
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Stats Tab */}
      {activeTab === "stats" &&
        (statsLoading ? (
          <LoadingSpinner text="Stats load ho rahe hain..." />
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
              {statCards.map((s) => (
                <div
                  key={s.label}
                  className={`${s.bg} rounded-2xl p-5 border border-transparent`}
                >
                  <p className={`text-3xl font-bold ${s.text}`}>
                    {s.value ?? "—"}
                  </p>
                  <p
                    className={`text-sm font-medium mt-1 ${s.text} opacity-80`}
                  >
                    {s.label}
                  </p>
                </div>
              ))}
            </div>

            {stats?.ticketsByCategory?.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h3 className="font-semibold text-slate-900 mb-4">
                  Category Breakdown
                </h3>
                <div className="space-y-3">
                  {stats.ticketsByCategory.map((cat) => (
                    <div
                      key={cat._id}
                      className="flex items-center gap-3"
                    >
                      <span className="text-sm text-slate-600 w-24 shrink-0">
                        {cat._id || "Unknown"}
                      </span>
                      <div className="1 bg-slate-100 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full transition-all"
                          style={{
                            width: `${(cat.count / stats.totalTickets) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="text-sm font-semibold text-slate-700 w-8">
                        {cat.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ))}

      {/* Team Tab */}
      {activeTab === "team" && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Add Agent */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Naya Agent Add Karo
            </h2>
            {addError && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-2 text-sm mb-4">
                ⚠️ {addError}
              </div>
            )}
            <div className="space-y-3">
              {[
                { key: "name", placeholder: "Agent ka naam", type: "text" },
                { key: "email", placeholder: "Agent ka email", type: "email" },
                {
                  key: "password",
                  placeholder: "Temporary password (min 6)",
                  type: "password",
                },
              ].map(({ key, placeholder, type }) => (
                <input
                  key={key}
                  type={type}
                  placeholder={placeholder}
                  value={newAgent[key]}
                  onChange={(e) =>
                    setNewAgent({ ...newAgent, [key]: e.target.value })
                  }
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              ))}
              <button
                onClick={() => addAgentMutation.mutate(newAgent)}
                disabled={
                  addAgentMutation.isPending ||
                  !newAgent.name ||
                  !newAgent.email ||
                  !newAgent.password
                }
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed
                           text-white font-semibold py-2.5 rounded-xl text-sm transition"
              >
                {addAgentMutation.isPending ? "Adding..." : "Agent Add Karo"}
              </button>
            </div>
          </div>

          {/* Team List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Team Members
            </h2>
            {usersLoading ? (
              <LoadingSpinner text="Loading..." />
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {users.length === 0 ? (
                  <p className="text-slate-400 text-sm">
                    Koi team member nahi hai
                  </p>
                ) : (
                  users.map((u) => (
                    <div
                      key={u._id}
                      className="flex items-center gap-3 py-2 border-b border-slate-50 last:border-0"
                    >
                      <div className="w-9 h-9 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 text-sm font-bold shrink-0">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {u.name}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {u.email} · {u.role}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          toggleMutation.mutate({
                            id: u._id,
                            isActive: !u.isActive,
                          })
                        }
                        className={`text-xs px-3 py-1 rounded-lg font-medium transition shrink-0 ${
                          u.isActive
                            ? "bg-green-50 text-green-700 hover:bg-red-50 hover:text-red-700"
                            : "bg-red-50 text-red-700 hover:bg-green-50 hover:text-green-700"
                        }`}
                      >
                        {u.isActive ? "✓ Active" : "✗ Inactive"}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FAQ Tab */}
      {activeTab === "faqs" && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Add FAQ */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">
              FAQ Add Karo
            </h2>
            <p className="text-slate-500 text-xs mb-4">
              Yeh FAQs AI use karta hai customer ke sawaalon ko automatically
              answer karne ke liye.
            </p>
            {faqError && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-2 text-sm mb-4">
                {faqError}
              </div>
            )}
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Question: Store hours kya hain?"
                value={newFaq.question}
                onChange={(e) =>
                  setNewFaq({ ...newFaq, question: e.target.value })
                }
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <textarea
                placeholder="Answer: Hum Mon-Sat 9am-8pm khule hain."
                value={newFaq.answer}
                onChange={(e) =>
                  setNewFaq({ ...newFaq, answer: e.target.value })
                }
                rows={3}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
              <button
                onClick={() => addFaqMutation.mutate(newFaq)}
                disabled={
                  addFaqMutation.isPending || !newFaq.question || !newFaq.answer
                }
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed
                           text-white font-semibold py-2.5 rounded-xl text-sm transition"
              >
                {addFaqMutation.isPending ? "Adding..." : "FAQ Add Karo"}
              </button>
            </div>
          </div>

          {/* FAQ List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Current FAQs ({faqs.length})
            </h2>
            {faqsLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {faqs.length === 0 ? (
                  <p className="text-slate-400 text-sm">
                    Koi FAQ nahi — upar add karo
                  </p>
                ) : (
                  faqs.map((faq, index) => (
                    <div
                      key={index}
                      className="border border-slate-100 rounded-xl p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="1">
                          <p className="text-sm font-semibold text-slate-800">
                            Q: {faq.question}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            A: {faq.answer}
                          </p>
                        </div>
                        <button
                          onClick={() => deleteFaqMutation.mutate(index)}
                          className="text-red-400 hover:text-red-600 text-xs shrink-0 mt-0.5"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
