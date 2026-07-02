import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { useListConversations, useDeleteConversation, getListConversationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Settings, Trash2, MessageSquare, Sun, Moon, Search } from "lucide-react";
import { useAppContext } from "@/contexts/AppContext";
import PremiumModal from "@/components/PremiumModal";

function formatDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return d.toLocaleDateString(undefined, { weekday: "long" });
  if (diffDays < 365) return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

interface SubStatus {
  status: string;
  plan: string | null;
  messageCount: number;
  limit: number;
  isActive: boolean;
}

const FREE_LIMIT = 20;

export default function Home() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { theme, toggleTheme, clientId, clientIdReady } = useAppContext();
  const { data: conversations = [], isLoading } = useListConversations();
  const deleteConversation = useDeleteConversation({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() }),
    },
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [showPremium, setShowPremium] = useState(false);
  const [claimSubmitted, setClaimSubmitted] = useState(false);
  const [subStatus, setSubStatus] = useState<SubStatus | null>(null);
  const [search, setSearch] = useState("");

  const apiBase = import.meta.env.VITE_API_URL || "";

  const fetchSubStatus = useCallback(async () => {
    if (!clientId) return;
    try {
      const res = await fetch(`${apiBase}/api/subscription/status`, {
        headers: { "X-Client-ID": clientId },
      });
      if (res.ok) {
        const data = await res.json() as SubStatus;
        setSubStatus(data);
        if (data.status === "pending") setClaimSubmitted(true);
      }
    } catch { /* ignore */ }
  }, [clientId, apiBase]);

  useEffect(() => { fetchSubStatus(); }, [fetchSubStatus]);

  if (!clientIdReady) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100dvh", background: "hsl(var(--background))" }}>
        <div style={{ width: 24, height: 24, borderRadius: "50%", border: "2px solid hsl(var(--border))", borderTopColor: "hsl(var(--primary))", animation: "spin 0.8s linear infinite" }} />
      </div>
    );
  }

  const isPremium = subStatus?.isActive ?? false;
  const isPending = subStatus?.status === "pending";
  const isLimited = subStatus !== null && !isPremium && (subStatus.messageCount ?? 0) >= FREE_LIMIT;

  const handleConfirmDelete = async (e: React.MouseEvent, id: number) => {
    e.preventDefault(); e.stopPropagation();
    setDeletingId(id); setConfirmDeleteId(null);
    try { await deleteConversation.mutateAsync({ id }); }
    finally { setDeletingId(null); }
  };

  const filtered = search.trim()
    ? conversations.filter(c => c.title?.toLowerCase().includes(search.toLowerCase()))
    : conversations;

  const userInitial = (clientId ?? "U").slice(0, 1).toUpperCase();

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "hsl(var(--sidebar))", overflow: "hidden" }}>

      {/* ── App title ── */}
      <div style={{ padding: "52px 20px 4px", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 700, color: "hsl(var(--foreground))", letterSpacing: "-0.02em", fontFamily: "Georgia, serif", lineHeight: 1 }}>
          DeepSeek
        </h1>
        <button
          onClick={toggleTheme}
          style={{ padding: 8, color: "hsl(var(--muted-foreground))", borderRadius: 10 }}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      {/* ── Nav items ── */}
      <nav style={{ padding: "12px 4px 4px" }}>
        {/* New chat */}
        <button
          onClick={() => navigate("/chat/new")}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "11px 16px", background: "none", border: "none", cursor: "pointer" }}
        >
          <span style={{
            width: 26, height: 26, borderRadius: "50%",
            border: "1.5px solid hsl(var(--primary))",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <Plus size={13} strokeWidth={2.5} style={{ color: "hsl(var(--primary))" }} />
          </span>
          <span style={{ fontSize: 15, fontWeight: 500, color: "hsl(var(--primary))" }}>New chat</span>
        </button>

        {/* Chats */}
        <button
          onClick={() => {}}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "11px 16px", background: "none", border: "none", cursor: "pointer" }}
        >
          <MessageSquare size={18} style={{ color: "hsl(var(--foreground))", flexShrink: 0 }} />
          <span style={{ fontSize: 15, fontWeight: 500, color: "hsl(var(--foreground))" }}>Chats</span>
        </button>

        {/* Settings */}
        <button
          onClick={() => navigate("/settings")}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "11px 16px", background: "none", border: "none", cursor: "pointer" }}
        >
          <Settings size={18} style={{ color: "hsl(var(--foreground))", flexShrink: 0 }} />
          <span style={{ fontSize: 15, fontWeight: 500, color: "hsl(var(--foreground))" }}>Settings</span>
        </button>
      </nav>

      {/* ── Divider ── */}
      <div style={{ height: 1, margin: "4px 0", background: "hsl(var(--border))" }} />

      {/* ── Recents ── */}
      <div style={{ flex: 1, overflowY: "auto", padding: "4px 0" }}>

        {/* Search */}
        {conversations.length > 3 && (
          <div style={{ padding: "8px 16px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 12, background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}>
              <Search size={14} style={{ color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search chats"
                style={{ background: "none", border: "none", outline: "none", fontSize: 14, color: "hsl(var(--foreground))", width: "100%", fontFamily: "var(--app-font-sans)" }}
              />
            </div>
          </div>
        )}

        {filtered.length > 0 && (
          <p style={{ fontSize: 12, fontWeight: 600, color: "hsl(var(--muted-foreground))", padding: "12px 20px 6px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Recents
          </p>
        )}

        {isLoading && (
          <div style={{ padding: "24px 20px", textAlign: "center" }}>
            <p style={{ fontSize: 13, color: "hsl(var(--muted-foreground))" }}>Loading…</p>
          </div>
        )}

        {!isLoading && filtered.length === 0 && !search && (
          <div style={{ padding: "32px 20px", textAlign: "center" }}>
            <p style={{ fontSize: 14, color: "hsl(var(--muted-foreground))" }}>No conversations yet</p>
            <button
              onClick={() => navigate("/chat/new")}
              style={{ marginTop: 12, fontSize: 14, color: "hsl(var(--primary))", background: "none", border: "none", cursor: "pointer", fontWeight: 500 }}
            >
              Start your first chat →
            </button>
          </div>
        )}

        {filtered.map(conv => {
          const isDeleting = deletingId === conv.id;
          const isConfirming = confirmDeleteId === conv.id;
          return (
            <div key={conv.id} style={{ position: "relative" }}>
              {isConfirming ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 16px", gap: 8 }}>
                  <span style={{ fontSize: 13, color: "hsl(var(--muted-foreground))" }}>Delete this chat?</span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={(e) => handleConfirmDelete(e, conv.id)} style={{ fontSize: 12, color: "hsl(var(--destructive))", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>Delete</button>
                    <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmDeleteId(null); }} style={{ fontSize: 12, color: "hsl(var(--muted-foreground))", background: "none", border: "none", cursor: "pointer" }}>Cancel</button>
                  </div>
                </div>
              ) : (
                <Link href={`/chat/${conv.id}`}>
                  <div
                    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 20px", cursor: "pointer" }}
                    className="group"
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "hsl(var(--muted) / 0.6)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p style={{ fontSize: 14, color: "hsl(var(--foreground))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: "1.4" }}>
                        {isDeleting ? "Deleting…" : conv.title}
                      </p>
                      <p style={{ fontSize: 12, color: "hsl(var(--muted-foreground))", marginTop: 1 }}>
                        {formatDate(conv.createdAt)}
                      </p>
                    </div>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmDeleteId(conv.id); }}
                      style={{ opacity: 0, padding: 4, color: "hsl(var(--muted-foreground))", background: "none", border: "none", cursor: "pointer", flexShrink: 0, marginLeft: 4 }}
                      className="group-hover:opacity-100"
                      onMouseEnter={e => {
                        (e.currentTarget as HTMLElement).style.opacity = "1";
                        (e.currentTarget as HTMLElement).style.color = "hsl(var(--destructive))";
                      }}
                      onMouseLeave={e => {
                        (e.currentTarget as HTMLElement).style.opacity = "";
                        (e.currentTarget as HTMLElement).style.color = "hsl(var(--muted-foreground))";
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </Link>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Bottom: user + upgrade ── */}
      <div style={{ borderTop: "1px solid hsl(var(--border))", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: "50%",
            background: "hsl(var(--secondary))",
            display: "flex", alignItems: "center", justifyContent: "center",
            flexShrink: 0,
          }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: "hsl(var(--foreground))" }}>{userInitial}</span>
          </div>
          {isPremium ? (
            <span style={{ fontSize: 13, color: "hsl(var(--foreground))", fontWeight: 500 }}>Premium</span>
          ) : (
            <button
              onClick={() => setShowPremium(true)}
              style={{ fontSize: 13, color: "hsl(var(--primary))", background: "none", border: "none", cursor: "pointer", fontWeight: 500 }}
            >
              Upgrade →
            </button>
          )}
        </div>
        <button
          onClick={() => navigate("/settings")}
          style={{ padding: 6, color: "hsl(var(--muted-foreground))", background: "none", border: "none", cursor: "pointer", borderRadius: 8 }}
        >
          <Settings size={18} />
        </button>
      </div>

      {/* ── Floating new chat button (Chats-view style) ── */}
      <div style={{ position: "fixed", bottom: 80, right: 20, zIndex: 50 }}>
        <button
          onClick={() => navigate("/chat/new")}
          style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "12px 20px", borderRadius: 9999,
            background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))",
            fontSize: 15, fontWeight: 600, boxShadow: "0 4px 20px hsl(var(--primary) / 0.4)",
            border: "none", cursor: "pointer",
          }}
        >
          <Plus size={16} strokeWidth={2.5} />
          New chat
        </button>
      </div>

      {showPremium && clientId && (
        <PremiumModal
          clientId={clientId}
          onClose={() => { setShowPremium(false); fetchSubStatus(); }}
          onClaimSubmitted={() => { setClaimSubmitted(true); fetchSubStatus(); }}
          claimStatus={claimSubmitted || isPending ? "pending" : "idle"}
          triggeredByLimit={isLimited}
        />
      )}
    </div>
  );
}
