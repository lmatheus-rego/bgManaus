"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Dice5,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Search,
  Send,
  ShoppingBag,
} from "lucide-react";
import { sendPrivateMessageAction } from "@/actions/bazar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LISTING_TYPE_LABELS, formatBRL } from "@/lib/constants/manaus";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Game, Message, Profile } from "@/types/database";
import type { InboxThread, InboxThreadListing } from "./types";

interface InboxClientProps {
  initialThreads: InboxThread[];
  currentUserId: string;
  initialActiveThreadKey?: string | null;
}

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "BG"
  );
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function formatThreadTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const isSameDay =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    if (isSameDay) {
      return formatMessageTime(iso);
    }

    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    }).format(date);
  } catch {
    return "";
  }
}

function formatDayLabel(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);

    const sameDay = (a: Date, b: Date) =>
      a.getDate() === b.getDate() &&
      a.getMonth() === b.getMonth() &&
      a.getFullYear() === b.getFullYear();

    if (sameDay(date, now)) return "Hoje";
    if (sameDay(date, yesterday)) return "Ontem";

    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return "";
  }
}

function sortThreads(threads: InboxThread[]): InboxThread[] {
  return [...threads].sort(
    (a, b) =>
      new Date(b.lastMessage.created_at).getTime() -
      new Date(a.lastMessage.created_at).getTime()
  );
}

export function InboxClient({
  initialThreads,
  currentUserId,
  initialActiveThreadKey = null,
}: InboxClientProps) {
  const [threads, setThreads] = useState<InboxThread[]>(() =>
    sortThreads(initialThreads)
  );
  const [activeThreadKey, setActiveThreadKey] = useState<string | null>(() => {
    if (
      initialActiveThreadKey &&
      initialThreads.some((t) => t.threadKey === initialActiveThreadKey)
    ) {
      return initialActiveThreadKey;
    }
    return initialThreads[0]?.threadKey ?? null;
  });
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(
    Boolean(initialActiveThreadKey)
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [draftText, setDraftText] = useState("");
  const [isSending, startSending] = useTransition();

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;

    return threads.filter((thread) => {
      const usernameMatch = thread.otherUser.username.toLowerCase().includes(q);
      const nameMatch = (thread.otherUser.full_name ?? "")
        .toLowerCase()
        .includes(q);
      const gameMatch = (thread.listing?.game?.title ?? "")
        .toLowerCase()
        .includes(q);
      const previewMatch = thread.lastMessage.content.toLowerCase().includes(q);

      return usernameMatch || nameMatch || gameMatch || previewMatch;
    });
  }, [threads, searchQuery]);

  const activeThread = useMemo(
    () => threads.find((t) => t.threadKey === activeThreadKey) ?? null,
    [threads, activeThreadKey]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.threadKey, activeThread?.messages.length]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();

    async function handleIncomingMessage(incoming: Message) {
      if (incoming.table_id !== null) return;
      if (
        incoming.sender_id !== currentUserId &&
        incoming.recipient_id !== currentUserId
      ) {
        return;
      }

      const otherUserId =
        incoming.sender_id === currentUserId
          ? incoming.recipient_id
          : incoming.sender_id;

      if (!otherUserId) return;

      const userGameId = incoming.user_game_id ?? null;
      const threadKey = `${otherUserId}::${userGameId ?? "direct"}`;

      let existsInState = false;
      setThreads((prev) => {
        const idx = prev.findIndex((t) => t.threadKey === threadKey);
        if (idx === -1) return prev;

        existsInState = true;
        const target = prev[idx];
        if (target.messages.some((m) => m.id === incoming.id)) {
          return prev;
        }

        const updatedMessages = [
          ...target.messages.filter((m) => Boolean(m.id)),
          incoming,
        ].sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        const updatedThread: InboxThread = {
          ...target,
          messages: updatedMessages,
          lastMessage: updatedMessages[updatedMessages.length - 1],
        };

        const next = [...prev];
        next[idx] = updatedThread;
        return sortThreads(next);
      });

      if (existsInState) return;

      // Mensagem de uma nova conversa: buscar perfil e anúncio relacionado
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", otherUserId)
        .maybeSingle();

      if (!profileData) return;

      let listingData: InboxThreadListing | null = null;
      if (userGameId) {
        const { data: ugData } = await supabase
          .from("user_games")
          .select("id, listing_type, price, condition, photos, games(*)")
          .eq("id", userGameId)
          .maybeSingle();

        if (ugData) {
          listingData = {
            id: ugData.id,
            listing_type: ugData.listing_type,
            price: ugData.price,
            condition: ugData.condition,
            photos: ugData.photos,
            game: (ugData.games as Game | null) ?? null,
          };
        }
      }

      const newThread: InboxThread = {
        threadKey,
        otherUser: profileData as Profile,
        userGameId,
        listing: listingData,
        messages: [incoming],
        lastMessage: incoming,
      };

      setThreads((prev) => {
        const existingIdx = prev.findIndex((t) => t.threadKey === threadKey);
        if (existingIdx !== -1) {
          const target = prev[existingIdx];
          if (target.messages.some((m) => m.id === incoming.id)) return prev;
          const updatedMessages = [
            ...target.messages.filter((m) => Boolean(m.id)),
            incoming,
          ].sort(
            (a, b) =>
              new Date(a.created_at).getTime() -
              new Date(b.created_at).getTime()
          );
          const next = [...prev];
          next[existingIdx] = {
            ...target,
            messages: updatedMessages,
            lastMessage: updatedMessages[updatedMessages.length - 1],
          };
          return sortThreads(next);
        }
        return sortThreads([newThread, ...prev]);
      });

      setActiveThreadKey((prevKey) => prevKey ?? threadKey);
    }

    const channel = supabase
      .channel(`inbox-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          void handleIncomingMessage(payload.new as Message);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  function handleSelectThread(threadKey: string) {
    setActiveThreadKey(threadKey);
    setMobileShowChat(true);
  }

  function handleSend() {
    if (!activeThread) return;
    const trimmed = draftText.trim();
    if (!trimmed) return;

    const targetThreadKey = activeThread.threadKey;
    const recipientId = activeThread.otherUser.id;
    const userGameId = activeThread.userGameId;

    startSending(async () => {
      const result = await sendPrivateMessageAction({
        recipientId,
        userGameId,
        content: trimmed,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      setDraftText("");
      setThreads((prev) => {
        const idx = prev.findIndex((t) => t.threadKey === targetThreadKey);
        if (idx === -1) return prev;

        const target = prev[idx];
        if (target.messages.some((m) => m.id === result.data.id)) {
          return prev;
        }

        const updatedMessages = [
          ...target.messages.filter((m) => Boolean(m.id)),
          result.data,
        ];
        const next = [...prev];
        next[idx] = {
          ...target,
          messages: updatedMessages,
          lastMessage: result.data,
        };
        return sortThreads(next);
      });
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Mensagens e Negociações
          </h1>
          <p className="text-sm text-muted-foreground">
            Conversas privadas em tempo real do Bazar Mesa Aberta Manaus.
          </p>
        </div>
        <Link
          href="/bazar"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-fit gap-1.5"
          )}
        >
          <ShoppingBag className="size-4 text-primary" />
          Voltar ao Bazar
        </Link>
      </div>

      {threads.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MessageSquare className="size-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            Nenhuma conversa iniciada ainda
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Explore os Board Games & RPGs anunciados no Bazar e clique em{" "}
            <strong className="text-foreground">Negociar</strong> para conversar
            com o anunciante.
          </p>
          <Link
            href="/bazar"
            className={cn(buttonVariants({ size: "default" }), "mt-5 gap-1.5")}
          >
            <ShoppingBag className="size-4" />
            Explorar o Bazar
          </Link>
        </div>
      ) : (
        <div className="grid h-[calc(100vh-14.5rem)] min-h-[520px] overflow-hidden rounded-2xl border border-border bg-card shadow-xs md:grid-cols-[340px_1fr]">
          {/* Coluna Esquerda: Lista de Negociações */}
          <aside
            className={cn(
              "flex min-h-0 flex-col border-border bg-card md:border-r",
              mobileShowChat ? "hidden md:flex" : "flex"
            )}
          >
            <div className="border-b border-border p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Filtrar por jogador ou jogo..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {filteredThreads.length === 0 ? (
                <div className="px-3 py-10 text-center text-xs text-muted-foreground">
                  Nenhuma conversa corresponde à sua busca.
                </div>
              ) : (
                <ul className="space-y-1">
                  {filteredThreads.map((thread) => {
                    const isSelected = thread.threadKey === activeThreadKey;
                    const otherName =
                      thread.otherUser.full_name || thread.otherUser.username;
                    const gameTitle = thread.listing?.game?.title ?? null;
                    const thumbUrl =
                      thread.listing?.photos[0] ??
                      thread.listing?.game?.cover_url ??
                      null;
                    const isLastOwn =
                      thread.lastMessage.sender_id === currentUserId;
                    const isDraftEmpty = !thread.lastMessage.id;

                    return (
                      <li key={thread.threadKey}>
                        <button
                          type="button"
                          onClick={() => handleSelectThread(thread.threadKey)}
                          className={cn(
                            "flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors",
                            isSelected
                              ? "bg-primary/10 ring-1 ring-primary/25"
                              : "hover:bg-muted/70"
                          )}
                        >
                          <div className="relative shrink-0">
                            <Avatar size="lg">
                              <AvatarImage
                                src={thread.otherUser.avatar_url ?? undefined}
                                alt={otherName}
                              />
                              <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                                {getInitials(otherName)}
                              </AvatarFallback>
                            </Avatar>
                            {thumbUrl && (
                              <div className="absolute -right-1 -bottom-1 size-5 overflow-hidden rounded-md border border-card bg-muted/80 p-0.5 shadow-xs">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={thumbUrl}
                                  alt={gameTitle ?? "Jogo"}
                                  className="size-full object-contain"
                                />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {otherName}
                              </p>
                              {!isDraftEmpty && (
                                <span className="shrink-0 text-[11px] text-muted-foreground">
                                  {formatThreadTimestamp(
                                    thread.lastMessage.created_at
                                  )}
                                </span>
                              )}
                            </div>

                            <p className="truncate text-xs font-medium text-primary">
                              {gameTitle ? gameTitle : "Conversa direta"}
                            </p>

                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {isDraftEmpty
                                ? "Inicie a conversa..."
                                : `${isLastOwn ? "Você: " : ""}${thread.lastMessage.content}`}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* Coluna Direita: Conversa Realtime */}
          <section
            className={cn(
              "flex min-h-0 flex-col bg-background/50",
              mobileShowChat ? "flex" : "hidden md:flex"
            )}
          >
            {activeThread ? (
              <>
                {/* Cabeçalho da Conversa */}
                <header className="flex flex-col gap-2 border-b border-border bg-card px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="md:hidden"
                        aria-label="Voltar para lista de conversas"
                        onClick={() => setMobileShowChat(false)}
                      >
                        <ArrowLeft className="size-4" />
                      </Button>

                      <Link
                        href={`/perfil/${activeThread.otherUser.username}`}
                        className="flex min-w-0 items-center gap-2.5 hover:opacity-85"
                      >
                        <Avatar>
                          <AvatarImage
                            src={activeThread.otherUser.avatar_url ?? undefined}
                            alt={
                              activeThread.otherUser.full_name ||
                              activeThread.otherUser.username
                            }
                          />
                          <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                            {getInitials(
                              activeThread.otherUser.full_name ||
                                activeThread.otherUser.username
                            )}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {activeThread.otherUser.full_name ||
                              activeThread.otherUser.username}
                          </p>
                          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                            <span>@{activeThread.otherUser.username}</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="size-3" />
                              {activeThread.otherUser.neighborhood}
                            </span>
                          </p>
                        </div>
                      </Link>
                    </div>

                    <Link
                      href={`/perfil/${activeThread.otherUser.username}`}
                      className="hidden shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline sm:inline-flex"
                    >
                      Ver perfil
                      <ExternalLink className="size-3" />
                    </Link>
                  </div>

                  {/* Card contextual do jogo do Bazar */}
                  {activeThread.listing && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/60 p-0.5">
                          {activeThread.listing.photos[0] ||
                          activeThread.listing.game?.cover_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={
                                activeThread.listing.photos[0] ||
                                activeThread.listing.game?.cover_url ||
                                ""
                              }
                              alt={
                                activeThread.listing.game?.title ??
                                "Jogo anunciado"
                              }
                              className="size-full object-contain"
                            />
                          ) : (
                            <Dice5 className="size-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {activeThread.listing.game?.title ??
                              "Jogo do Bazar"}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            {activeThread.listing.listing_type === "none" ? (
                              <Badge variant="outline" className="h-4 text-[10px]">
                                Anúncio encerrado
                              </Badge>
                            ) : (
                              <>
                                <Badge
                                  variant={
                                    activeThread.listing.listing_type === "trade"
                                      ? "secondary"
                                      : "default"
                                  }
                                  className="h-4 text-[10px]"
                                >
                                  {activeThread.listing.listing_type === "trade"
                                    ? "Apenas Troca"
                                    : formatBRL(activeThread.listing.price)}
                                </Badge>
                                <span>
                                  {
                                    LISTING_TYPE_LABELS[
                                      activeThread.listing.listing_type
                                    ]
                                  }
                                </span>
                              </>
                            )}
                            {activeThread.listing.condition && (
                              <span>• {activeThread.listing.condition}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <Link
                        href="/bazar"
                        className="shrink-0 text-xs font-medium text-primary hover:underline"
                      >
                        Ir ao Bazar
                      </Link>
                    </div>
                  )}
                </header>

                {/* Mensagens */}
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {activeThread.messages.filter((m) => Boolean(m.id)).length ===
                  0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <p className="text-sm font-medium text-foreground">
                        Envie a primeira mensagem para @
                        {activeThread.otherUser.username}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Combine os detalhes da venda ou troca com segurança.
                      </p>
                    </div>
                  ) : (
                    activeThread.messages
                      .filter((m) => Boolean(m.id))
                      .map((msg, idx, list) => {
                        const isOwn = msg.sender_id === currentUserId;
                        const currentDay = formatDayLabel(msg.created_at);
                        const prevDay =
                          idx > 0
                            ? formatDayLabel(list[idx - 1].created_at)
                            : null;
                        const showDayDivider = currentDay !== prevDay;

                        return (
                          <div key={msg.id} className="space-y-3">
                            {showDayDivider && (
                              <div className="flex justify-center">
                                <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                                  {currentDay}
                                </span>
                              </div>
                            )}

                            <div
                              className={cn(
                                "flex flex-col gap-0.5",
                                isOwn ? "items-end" : "items-start"
                              )}
                            >
                              <div
                                className={cn(
                                  "max-w-[82%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap break-words shadow-2xs sm:max-w-[70%]",
                                  isOwn
                                    ? "rounded-br-sm bg-primary text-primary-foreground"
                                    : "rounded-bl-sm border border-border bg-card text-foreground"
                                )}
                              >
                                {msg.content}
                              </div>
                              <span className="px-1 text-[10px] text-muted-foreground">
                                {formatMessageTime(msg.created_at)}
                              </span>
                            </div>
                          </div>
                        );
                      })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Formulário de Resposta */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex items-end gap-2 border-t border-border bg-card p-3"
                >
                  <Textarea
                    rows={2}
                    maxLength={2000}
                    placeholder={`Responder para @${activeThread.otherUser.username}...`}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    disabled={isSending}
                    className="min-h-11 max-h-28 flex-1 resize-none"
                  />
                  <Button
                    type="submit"
                    size="icon-lg"
                    disabled={isSending || !draftText.trim()}
                    aria-label="Enviar mensagem"
                  >
                    {isSending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-muted-foreground">
                <MessageSquare className="size-8 opacity-40" />
                <p className="mt-2 text-sm">
                  Selecione uma conversa à esquerda para visualizar as mensagens.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
