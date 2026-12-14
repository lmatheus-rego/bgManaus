"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2, MessageSquare, Send } from "lucide-react";
import { sendTableMessageAction } from "@/actions/mesas";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Message, Profile } from "@/types/database";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export type ChatSenderProfile = Pick<
  Profile,
  "id" | "username" | "full_name" | "avatar_url"
>;

interface TableChatProps {
  tableId: string;
  currentUserId: string;
  hostId: string;
  initialMessages: Message[];
  initialProfiles: ChatSenderProfile[];
}

function formatMessageTime(isoDate: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Manaus",
  }).format(new Date(isoDate));
}

function getInitials(profile?: ChatSenderProfile): string {
  const source = profile?.username || "JG";
  return source
    .split(/[\s._-]+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function TableChat({
  tableId,
  currentUserId,
  hostId,
  initialMessages,
  initialProfiles,
}: TableChatProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [profilesById, setProfilesById] = useState<
    Record<string, ChatSenderProfile>
  >(() => {
    const map: Record<string, ChatSenderProfile> = {};
    for (const profile of initialProfiles) {
      map[profile.id] = profile;
    }
    return map;
  });
  const [content, setContent] = useState("");
  const [isSending, startSending] = useTransition();

  const profilesRef = useRef<Record<string, ChatSenderProfile>>(profilesById);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    profilesRef.current = profilesById;
  }, [profilesById]);

  // Autoscroll para a última mensagem
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  // Assinatura Realtime da tabela messages filtrada por table_id
  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`table-chat-${tableId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `table_id=eq.${tableId}`,
        },
        async (payload) => {
          const incoming = payload.new as Message;
          if (!incoming || !incoming.id) return;

          if (!profilesRef.current[incoming.sender_id]) {
            const { data: senderProfile } = await supabase
              .from("profiles")
              .select("id, username, full_name, avatar_url")
              .eq("id", incoming.sender_id)
              .maybeSingle();

            if (senderProfile) {
              profilesRef.current = {
                ...profilesRef.current,
                [senderProfile.id]: senderProfile,
              };
              setProfilesById((prev) => ({
                ...prev,
                [senderProfile.id]: senderProfile,
              }));
            }
          }

          setMessages((prev) => {
            if (prev.some((msg) => msg.id === incoming.id)) {
              return prev;
            }
            return [...prev, incoming];
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [tableId]);

  function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;

    startSending(async () => {
      const result = await sendTableMessageAction(tableId, trimmed);
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      setContent("");
      const sent = result.data;
      setMessages((prev) => {
        if (prev.some((msg) => msg.id === sent.id)) {
          return prev;
        }
        return [...prev, sent];
      });
    });
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="size-5 text-primary" />
          Chat da Mesa
        </CardTitle>
        <CardDescription>
          Espaço em tempo real exclusivo para o anfitrião e jogadores
          confirmados combinarem detalhes da partida.
        </CardDescription>
      </CardHeader>

      <CardContent className="p-0">
        <div
          ref={listRef}
          className="flex h-80 flex-col gap-3 overflow-y-auto p-4"
        >
          {messages.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
              <MessageSquare className="size-8 opacity-35" />
              <p>Nenhuma mensagem ainda. Mande um alô para o grupo!</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isOwn = msg.sender_id === currentUserId;
              const sender = profilesById[msg.sender_id];
              const isSenderHost = msg.sender_id === hostId;
              const senderName = sender?.username
                ? `@${sender.username}`
                : "Jogador";

              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex items-end gap-2",
                    isOwn ? "flex-row-reverse" : "flex-row"
                  )}
                >
                  {!isOwn && (
                    <Avatar size="sm" className="mb-0.5 shrink-0">
                      <AvatarImage
                        src={sender?.avatar_url ?? undefined}
                        alt={senderName}
                      />
                      <AvatarFallback>{getInitials(sender)}</AvatarFallback>
                    </Avatar>
                  )}

                  <div
                    className={cn(
                      "flex max-w-[82%] flex-col gap-1",
                      isOwn ? "items-end" : "items-start"
                    )}
                  >
                    <div className="flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
                      {isOwn ? (
                        <span>Você</span>
                      ) : sender?.username ? (
                        <Link
                          href={`/perfil/${sender.username}`}
                          className="font-medium text-foreground hover:text-primary hover:underline"
                        >
                          @{sender.username}
                        </Link>
                      ) : (
                        <span className="font-medium text-foreground">
                          {senderName}
                        </span>
                      )}
                      {isSenderHost && (
                        <span className="rounded border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          Anfitrião
                        </span>
                      )}
                      <span>• {formatMessageTime(msg.created_at)}</span>
                    </div>

                    <div
                      className={cn(
                        "rounded-2xl px-3.5 py-2 text-sm break-words whitespace-pre-wrap",
                        isOwn
                          ? "rounded-br-sm bg-primary font-medium text-primary-foreground"
                          : "rounded-bl-sm border border-border bg-secondary text-secondary-foreground"
                      )}
                    >
                      {msg.content}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>

      <CardFooter className="border-t border-border bg-muted/20 p-3">
        <form
          onSubmit={handleSendMessage}
          className="flex w-full items-center gap-2"
        >
          <Input
            type="text"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Escreva uma mensagem para a mesa..."
            maxLength={2000}
            disabled={isSending}
            aria-label="Escreva uma mensagem para a mesa"
          />
          <Button
            type="submit"
            size="icon"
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
      </CardFooter>
    </Card>
  );
}
