"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  Clock,
  Loader2,
  LogIn,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import {
  cancelJoinRequestAction,
  requestJoinTableAction,
  updateParticipantStatusAction,
  updateTableStatusAction,
} from "@/actions/mesas";
import { TABLE_STATUS_LABELS } from "@/lib/constants/manaus";
import type {
  ParticipantStatus,
  Profile,
  TableParticipant,
  TableStatus,
} from "@/types/database";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export interface ParticipantWithProfile
  extends Pick<
    TableParticipant,
    "id" | "user_id" | "status" | "message" | "created_at"
  > {
  profile: Pick<
    Profile,
    "id" | "username" | "full_name" | "avatar_url" | "neighborhood"
  > | null;
}

interface TableDetailActionsProps {
  tableId: string;
  tableStatus: TableStatus;
  maxPlayers: number;
  occupiedSeats: number;
  isAuthenticated: boolean;
  isHost: boolean;
  myParticipation: Pick<
    TableParticipant,
    "id" | "status" | "message" | "created_at"
  > | null;
  participants: ParticipantWithProfile[];
}

function getInitials(name?: string | null, username?: string | null): string {
  const source = name || username || "JG";
  return source
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function TableDetailActions({
  tableId,
  tableStatus,
  maxPlayers,
  occupiedSeats,
  isAuthenticated,
  isHost,
  myParticipation,
  participants,
}: TableDetailActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingParticipantId, setPendingParticipantId] = useState<
    string | null
  >(null);
  const [joinMessage, setJoinMessage] = useState("");

  const pendingRequests = participants.filter((p) => p.status === "pending");
  const approvedParticipants = participants.filter(
    (p) => p.status === "approved"
  );
  const isTableFull = occupiedSeats >= maxPlayers;

  function handleRequestJoin(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await requestJoinTableAction(
        tableId,
        joinMessage.trim() || undefined
      );
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setJoinMessage("");
      toast.success("Solicitação enviada! Aguarde a aprovação do anfitrião.");
      router.refresh();
    });
  }

  function handleCancelRequest() {
    startTransition(async () => {
      const result = await cancelJoinRequestAction(tableId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Participação cancelada.");
      router.refresh();
    });
  }

  function handleParticipantStatus(
    participantId: string,
    status: Extract<ParticipantStatus, "approved" | "rejected">
  ) {
    setPendingParticipantId(participantId);
    startTransition(async () => {
      const result = await updateParticipantStatusAction(
        tableId,
        participantId,
        status
      );
      setPendingParticipantId(null);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        status === "approved"
          ? "Jogador aprovado na mesa!"
          : "Solicitação recusada."
      );
      router.refresh();
    });
  }

  function handleTableStatusChange(nextStatus: TableStatus) {
    if (nextStatus === tableStatus) return;
    startTransition(async () => {
      const result = await updateTableStatusAction(tableId, nextStatus);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `Status da mesa alterado para "${TABLE_STATUS_LABELS[nextStatus]}".`
      );
      router.refresh();
    });
  }

  if (!isAuthenticated) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="size-5 text-primary" />
            Participar desta mesa
          </CardTitle>
          <CardDescription>
            Entre na sua conta para solicitar uma vaga e liberar o chat com os
            jogadores.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href={`/login?redirect=/mesas/${tableId}`}
            className={buttonVariants({ className: "w-full gap-2" })}
          >
            <LogIn className="size-4" />
            Entrar para solicitar vaga
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (!isHost) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="size-5 text-primary" />
            Sua Participação
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!myParticipation && (
            <>
              {tableStatus === "open" && !isTableFull ? (
                <form onSubmit={handleRequestJoin} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="join-message">
                      Mensagem para o anfitrião (opcional)
                    </Label>
                    <Textarea
                      id="join-message"
                      rows={2}
                      maxLength={300}
                      placeholder="Ex.: Oi! Nunca joguei esse, mas aprendo rápido. Posso levar um refrigerante!"
                      value={joinMessage}
                      onChange={(e) => setJoinMessage(e.target.value)}
                      disabled={isPending}
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="w-full gap-2"
                  >
                    {isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <UserPlus className="size-4" />
                    )}
                    Solicitar Vaga
                  </Button>
                </form>
              ) : (
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                  {tableStatus === "cancelled" &&
                    "Esta mesa foi cancelada pelo anfitrião."}
                  {tableStatus === "finished" &&
                    "Esta mesa já foi finalizada."}
                  {(tableStatus === "full" ||
                    (tableStatus === "open" && isTableFull)) &&
                    "Todas as vagas desta mesa já foram preenchidas."}
                </div>
              )}
            </>
          )}

          {myParticipation?.status === "pending" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/15 p-3">
                <div className="flex items-center gap-2">
                  <Clock className="size-4 text-amber-700 dark:text-amber-300" />
                  <span className="text-sm font-medium text-amber-800 dark:text-amber-200">
                    Solicitação enviada
                  </span>
                </div>
                <Badge
                  variant="outline"
                  className="border-amber-500/40 bg-amber-500/20 text-amber-800 dark:text-amber-200"
                >
                  Aguardando aprovação
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Assim que o anfitrião aprovar sua entrada, o chat da mesa (e o
                endereço completo, quando configurado) será liberado
                automaticamente.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelRequest}
                disabled={isPending}
                className="w-full gap-1.5 border-destructive/35 text-red-300 hover:bg-destructive/15 hover:text-red-200"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <X className="size-4" />
                )}
                Cancelar solicitação
              </Button>
            </div>
          )}

          {myParticipation?.status === "approved" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/15 p-3">
                <div className="flex items-center gap-2">
                  <UserCheck className="size-4 text-emerald-700 dark:text-emerald-300" />
                  <span className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                    Você está na mesa!
                  </span>
                </div>
                <Badge className="border-emerald-500/40 bg-emerald-600 text-white hover:bg-emerald-600">
                  Vaga confirmada
                </Badge>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelRequest}
                disabled={isPending}
                className="w-full gap-1.5 text-muted-foreground hover:border-destructive/35 hover:bg-destructive/10 hover:text-red-300"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <UserMinus className="size-4" />
                )}
                Sair da mesa
              </Button>
            </div>
          )}

          {myParticipation?.status === "rejected" && (
            <div className="space-y-2 rounded-lg border border-destructive/35 bg-destructive/10 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-red-300">
                  Solicitação não aprovada
                </span>
                <Badge variant="destructive">Recusada</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Sua solicitação para esta mesa foi recusada pelo anfitrião.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  // Painel do Anfitrião
  return (
    <Card className="border-primary/25">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-primary" />
          Painel do Anfitrião
        </CardTitle>
        <CardDescription>
          Gerencie o status da mesa e aprove os jogadores solicitantes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Status da Mesa */}
        <div className="space-y-1.5">
          <Label>Status da mesa</Label>
          <Select
            value={tableStatus}
            onValueChange={(value) => {
              if (
                value === "open" ||
                value === "full" ||
                value === "cancelled" ||
                value === "finished"
              ) {
                handleTableStatusChange(value);
              }
            }}
            disabled={isPending}
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {(val: string | null) => {
                  if (
                    val === "open" ||
                    val === "full" ||
                    val === "cancelled" ||
                    val === "finished"
                  ) {
                    return TABLE_STATUS_LABELS[val];
                  }
                  return "Selecionar status";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {(
                Object.keys(TABLE_STATUS_LABELS) as Array<
                  keyof typeof TABLE_STATUS_LABELS
                >
              ).map((key) => (
                <SelectItem key={key} value={key}>
                  {TABLE_STATUS_LABELS[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Solicitações Pendentes */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-foreground">
              Solicitações pendentes
            </h4>
            <Badge variant="secondary">{pendingRequests.length}</Badge>
          </div>

          {pendingRequests.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
              Nenhuma solicitação pendente no momento.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingRequests.map((req) => {
                const profile = req.profile;
                const displayName =
                  profile?.full_name || profile?.username || "Jogador";
                const isThisLoading =
                  isPending && pendingParticipantId === req.id;

                return (
                  <div
                    key={req.id}
                    className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar size="sm">
                          <AvatarImage
                            src={profile?.avatar_url ?? undefined}
                            alt={displayName}
                          />
                          <AvatarFallback>
                            {getInitials(
                              profile?.full_name,
                              profile?.username
                            )}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {displayName}
                          </p>
                          {profile?.username ? (
                            <Link
                              href={`/perfil/${profile.username}`}
                              className="text-xs text-primary hover:underline"
                            >
                              @{profile.username} • {profile.neighborhood}
                            </Link>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Manaus
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {req.message && (
                      <p className="rounded-md border border-border/70 bg-card px-2.5 py-1.5 text-xs text-muted-foreground italic">
                        &ldquo;{req.message}&rdquo;
                      </p>
                    )}

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1 gap-1"
                        disabled={isPending || isTableFull}
                        onClick={() =>
                          handleParticipantStatus(req.id, "approved")
                        }
                      >
                        {isThisLoading ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Check className="size-3.5" />
                        )}
                        Aprovar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="flex-1 gap-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        disabled={isPending}
                        onClick={() =>
                          handleParticipantStatus(req.id, "rejected")
                        }
                      >
                        <UserX className="size-3.5" />
                        Recusar
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Gerenciar Aprovados */}
        {approvedParticipants.length > 0 && (
          <div className="space-y-2 border-t border-border pt-3">
            <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Aprovados ({approvedParticipants.length})
            </h4>
            <ul className="space-y-1.5">
              {approvedParticipants.map((participant) => {
                const profile = participant.profile;
                const displayName =
                  profile?.full_name || profile?.username || "Jogador";
                return (
                  <li
                    key={participant.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar size="sm">
                        <AvatarImage
                          src={profile?.avatar_url ?? undefined}
                          alt={displayName}
                        />
                        <AvatarFallback>
                          {getInitials(profile?.full_name, profile?.username)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate font-medium">
                        {profile?.username ? (
                          <Link
                            href={`/perfil/${profile.username}`}
                            className="hover:text-primary hover:underline"
                          >
                            @{profile.username}
                          </Link>
                        ) : (
                          displayName
                        )}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={isPending}
                      onClick={() =>
                        handleParticipantStatus(participant.id, "rejected")
                      }
                      className="text-muted-foreground hover:text-destructive"
                    >
                      Remover
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
