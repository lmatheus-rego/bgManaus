"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  Dice5,
  MessageSquare,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/notifications";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { NotificationItem, NotificationType } from "@/types/database";

interface NotificationBellProps {
  userId: string;
  initialNotifications: NotificationItem[];
}

function formatRelativeTimePt(isoDate: string): string {
  try {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const diffMin = Math.max(0, Math.floor(diffMs / 60_000));
    if (diffMin < 1) return "agora";
    if (diffMin < 60) return `há ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `há ${diffHours} h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "ontem";
    return `há ${diffDays} dias`;
  } catch {
    return "";
  }
}

function NotificationIcon({ type }: { type: NotificationType }) {
  if (type === "bazar_message") {
    return <MessageSquare className="size-4 text-amber-600 dark:text-amber-400" />;
  }
  if (type === "new_bazar_item") {
    return <ShoppingBag className="size-4 text-amber-600 dark:text-amber-400" />;
  }
  if (type === "new_table") {
    return <Dice5 className="size-4 text-primary" />;
  }
  if (type === "table_join_request" || type === "table_approved") {
    return <Users className="size-4 text-primary" />;
  }
  return <Sparkles className="size-4 text-sky-600 dark:text-sky-400" />;
}

export function NotificationBell({
  userId,
  initialNotifications,
}: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>(initialNotifications);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(initialNotifications);
  }, [initialNotifications]);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`user-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as NotificationItem;
          setItems((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 30);
          });
          toast.info(incoming.title, {
            description: incoming.body,
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const unreadCount = items.filter((n) => !n.is_read).length;

  function handleOpenNotification(item: NotificationItem) {
    setOpen(false);
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      startTransition(async () => {
        await markNotificationReadAction(item.id);
      });
    }
    router.push(item.link);
  }

  function handleMarkAllRead() {
    if (unreadCount === 0) return;
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    startTransition(async () => {
      await markAllNotificationsReadAction();
    });
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={
              unreadCount > 0
                ? `${unreadCount} notificações não lidas`
                : "Notificações"
            }
            className="relative rounded-full border-border bg-card/80"
          />
        }
      >
        <Bell className="size-4 text-foreground" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] leading-4 font-extrabold text-stone-950 shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 p-0 sm:w-96">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between gap-2 px-3 py-2.5">
            <span className="text-sm font-bold text-foreground">
              Notificações
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                <CheckCheck className="size-3.5" />
                Marcar todas como lidas
              </button>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="my-0" />

        <div className="max-h-80 overflow-y-auto">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              Nenhuma notificação ainda. Avisaremos quando surgirem novas mesas,
              novos itens no Bazar, pedidos de vaga ou mensagens.
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenNotification(item)}
                  className={cn(
                    "flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-muted/70",
                    !item.is_read && "bg-primary/5"
                  )}
                >
                  <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card">
                    <NotificationIcon type={item.type} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          "line-clamp-1 text-xs text-foreground",
                          !item.is_read ? "font-bold" : "font-medium"
                        )}
                      >
                        {item.title}
                      </p>
                      {!item.is_read && (
                        <span className="mt-1 size-2 shrink-0 rounded-full bg-amber-500" />
                      )}
                    </div>
                    <p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                      {item.body}
                    </p>
                    <p className="text-[10px] font-medium text-primary">
                      {formatRelativeTimePt(item.created_at)} • Ver detalhes →
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
