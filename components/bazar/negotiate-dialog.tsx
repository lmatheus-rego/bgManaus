"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Dice5,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
} from "lucide-react";
import { sendPrivateMessageAction } from "@/actions/bazar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { LISTING_TYPE_LABELS, formatBRL } from "@/lib/constants/manaus";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Message } from "@/types/database";
import type { BazarListing } from "./types";

interface NegotiateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listing: BazarListing | null;
  currentUserId: string | null;
}

const QUICK_SUGGESTIONS = [
  "Olá! Esse jogo ainda está disponível?",
  "Aceita proposta ou troca por outro título?",
  "Podemos combinar entrega em algum bairro de Manaus?",
] as const;

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function NegotiateDialog({
  open,
  onOpenChange,
  listing,
  currentUserId,
}: NegotiateDialogProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [content, setContent] = useState("");
  const [isSending, startSending] = useTransition();
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const listingId = listing?.id ?? null;
  const sellerId = listing?.user_id ?? null;

  useEffect(() => {
    if (!open || !listingId || !sellerId || !currentUserId) {
      setMessages([]);
      return;
    }

    if (!isSupabaseConfigured()) {
      return;
    }

    let isActive = true;
    const supabase = createClient();

    async function loadHistory() {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("messages")
          .select("*")
          .is("table_id", null)
          .eq("user_game_id", listingId as string)
          .or(
            `and(sender_id.eq.${currentUserId},recipient_id.eq.${sellerId}),and(sender_id.eq.${sellerId},recipient_id.eq.${currentUserId})`
          )
          .order("created_at", { ascending: true });

        if (!isActive) return;

        if (error) {
          toast.error("Não foi possível carregar o histórico desta negociação.");
          return;
        }

        setMessages(data ?? []);
      } finally {
        if (isActive) setIsLoading(false);
      }
    }

    void loadHistory();

    const channel = supabase
      .channel(`negotiate-${listingId}-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const incoming = payload.new as Message;
          if (incoming.table_id !== null) return;
          if (incoming.user_game_id !== listingId) return;

          const involvesPair =
            (incoming.sender_id === currentUserId &&
              incoming.recipient_id === sellerId) ||
            (incoming.sender_id === sellerId &&
              incoming.recipient_id === currentUserId);

          if (!involvesPair) return;

          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
        }
      )
      .subscribe();

    return () => {
      isActive = false;
      void supabase.removeChannel(channel);
    };
  }, [open, listingId, sellerId, currentUserId]);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  if (!listing) return null;

  const sellerName = listing.seller.username
    ? `@${listing.seller.username}`
    : "Anunciante";
  const sellerInitials = sellerName
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const thumbUrl = listing.photos[0] || listing.game.cover_url;

  function submitMessage(textToSend: string) {
    if (!listing || !currentUserId) return;
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    startSending(async () => {
      const result = await sendPrivateMessageAction({
        recipientId: listing.user_id,
        userGameId: listing.id,
        content: trimmed,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      setContent("");
      setMessages((prev) => {
        if (prev.some((m) => m.id === result.data.id)) return prev;
        return [...prev, result.data];
      });
    });
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitMessage(content);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-3 overflow-hidden sm:max-w-lg">
        <DialogHeader className="space-y-1">
          <div className="flex items-center justify-between gap-2 pr-7">
            <DialogTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="size-4 text-primary" />
              Negociar no Bazar
            </DialogTitle>
            <Link
              href={`/mensagens?listing=${listing.id}&user=${listing.user_id}`}
              className={cn(
                buttonVariants({ variant: "ghost", size: "xs" }),
                "text-primary"
              )}
              onClick={() => onOpenChange(false)}
            >
              Abrir Inbox
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          <DialogDescription>
            Conversa privada em tempo real com o anunciante.
          </DialogDescription>
        </DialogHeader>

        {/* Resumo do Anúncio + Anunciante */}
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-2.5">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 p-0.5">
            {thumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumbUrl}
                alt={listing.game.title}
                className="size-full object-contain"
              />
            ) : (
              <Dice5 className="size-6 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-foreground">
                {listing.game.title}
              </p>
              <Badge
                variant={
                  listing.listing_type === "trade" ? "secondary" : "default"
                }
                className="text-[10px]"
              >
                {listing.listing_type === "trade"
                  ? "Apenas Troca"
                  : formatBRL(listing.price)}
              </Badge>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Link
                href={`/perfil/${listing.seller.username}`}
                className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary"
                onClick={() => onOpenChange(false)}
              >
                <Avatar size="sm" className="size-4">
                  <AvatarImage
                    src={listing.seller.avatar_url ?? undefined}
                    alt={sellerName}
                  />
                  <AvatarFallback className="text-[9px]">
                    {sellerInitials || "BG"}
                  </AvatarFallback>
                </Avatar>
                @{listing.seller.username}
              </Link>
              <span>•</span>
              <span className="inline-flex items-center gap-0.5">
                <MapPin className="size-3" />
                {listing.seller.neighborhood}
              </span>
              {listing.condition && (
                <>
                  <span>•</span>
                  <span>{listing.condition}</span>
                </>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {LISTING_TYPE_LABELS[listing.listing_type]}
            </p>
          </div>
        </div>

        {/* Histórico de Mensagens */}
        <div className="flex min-h-60 max-h-80 flex-1 flex-col gap-2.5 overflow-y-auto rounded-xl border border-border bg-background p-3">
          {isLoading ? (
            <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              Carregando conversa...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Inicie a negociação com @{listing.seller.username}
                </p>
                <p className="text-xs text-muted-foreground">
                  Tire dúvidas sobre componentes, estado ou local de entrega em
                  Manaus.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {QUICK_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={isSending}
                    onClick={() => submitMessage(suggestion)}
                    className="rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const isOwn = msg.sender_id === currentUserId;
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex flex-col gap-0.5",
                      isOwn ? "items-end" : "items-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap break-words",
                        isOwn
                          ? "rounded-br-sm bg-primary text-primary-foreground"
                          : "rounded-bl-sm border border-border bg-card text-foreground"
                      )}
                    >
                      {msg.content}
                    </div>
                    <span className="px-1 text-[10px] text-muted-foreground">
                      {formatTime(msg.created_at)}
                    </span>
                  </div>
                );
              })}
              <div ref={scrollEndRef} />
            </>
          )}
        </div>

        {/* Envio de Mensagem */}
        <form onSubmit={handleFormSubmit} className="flex items-end gap-2">
          <Textarea
            rows={2}
            maxLength={2000}
            placeholder="Escreva sua proposta ou pergunta..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitMessage(content);
              }
            }}
            disabled={isSending}
            className="min-h-11 max-h-28 flex-1 resize-none"
          />
          <Button
            type="submit"
            size="icon-lg"
            disabled={isSending || !content.trim()}
            aria-label="Enviar mensagem"
          >
            {isSending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
