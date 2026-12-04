"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Crown,
  Loader2,
  LogOut,
  Plus,
  Shield,
  UserPlus,
  Users,
} from "lucide-react";
import {
  addTeamMemberAction,
  createTeamAction,
  leaveTeamAction,
} from "@/actions/competicoes";
import type { Profile, Team } from "@/types/database";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export type TeamProfileSummary = Pick<
  Profile,
  "id" | "username" | "full_name" | "avatar_url" | "neighborhood"
>;

export interface TeamMemberWithProfile {
  id: string;
  user_id: string;
  joined_at: string;
  profile: TeamProfileSummary | null;
}

export interface TeamWithMembers extends Team {
  captain: TeamProfileSummary | null;
  team_members: TeamMemberWithProfile[];
}

interface TeamsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teams: TeamWithMembers[];
  currentUserId: string | null;
  isStaff: boolean;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function TeamsDialog({
  open,
  onOpenChange,
  teams,
  currentUserId,
  isStaff,
}: TeamsDialogProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"list" | "create">("list");

  // Formulário de nova equipe
  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");
  const [isCreating, startCreating] = useTransition();

  // Estado por equipe para adicionar membro ou sair
  const [inviteInputs, setInviteInputs] = useState<Record<string, string>>({});
  const [addingTeamId, setAddingTeamId] = useState<string | null>(null);
  const [leavingTeamId, setLeavingTeamId] = useState<string | null>(null);
  const [confirmLeaveId, setConfirmLeaveId] = useState<string | null>(null);

  const myTeams = currentUserId
    ? teams.filter(
        (t) =>
          t.captain_id === currentUserId ||
          t.team_members.some((m) => m.user_id === currentUserId)
      )
    : [];

  const otherTeams = currentUserId
    ? teams.filter(
        (t) =>
          t.captain_id !== currentUserId &&
          !t.team_members.some((m) => m.user_id === currentUserId)
      )
    : teams;

  function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    startCreating(async () => {
      const result = await createTeamAction({
        name: teamName,
        description: teamDescription || undefined,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(`Equipe "${result.data.name}" criada com sucesso!`);
      setTeamName("");
      setTeamDescription("");
      setActiveTab("list");
      router.refresh();
    });
  }

  async function handleAddMember(teamId: string, e: React.FormEvent) {
    e.preventDefault();
    const usernameOrId = (inviteInputs[teamId] ?? "").trim();
    if (!usernameOrId) {
      toast.error("Informe o @username do jogador.");
      return;
    }

    setAddingTeamId(teamId);
    try {
      const result = await addTeamMemberAction({ teamId, usernameOrId });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`@${result.data.username} adicionado à equipe!`);
      setInviteInputs((prev) => ({ ...prev, [teamId]: "" }));
      router.refresh();
    } finally {
      setAddingTeamId(null);
    }
  }

  async function handleLeaveTeam(teamId: string) {
    setLeavingTeamId(teamId);
    try {
      const result = await leaveTeamAction(teamId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.data.message);
      setConfirmLeaveId(null);
      router.refresh();
    } finally {
      setLeavingTeamId(null);
    }
  }

  function renderTeamCard(team: TeamWithMembers) {
    const isCaptain = Boolean(currentUserId && team.captain_id === currentUserId);
    const isMember = Boolean(
      currentUserId &&
        (isCaptain || team.team_members.some((m) => m.user_id === currentUserId))
    );
    const canManageMembers = isCaptain || isStaff;
    const isConfirmingLeave = confirmLeaveId === team.id;
    const otherMembersCount = team.team_members.filter(
      (m) => m.user_id !== team.captain_id
    ).length;

    return (
      <div
        key={team.id}
        className="rounded-xl border border-border bg-card p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-foreground">
                {team.name}
              </h4>
              <Badge variant="secondary" className="text-[11px]">
                {team.team_members.length}{" "}
                {team.team_members.length === 1 ? "integrante" : "integrantes"}
              </Badge>
              {isCaptain && (
                <Badge className="gap-1 bg-amber-500/15 text-amber-800 hover:bg-amber-500/20">
                  <Crown className="size-3" />
                  Capitão
                </Badge>
              )}
            </div>
            {team.description && (
              <p className="mt-1 text-xs text-muted-foreground">
                {team.description}
              </p>
            )}
          </div>

          {isMember && (
            <div className="shrink-0">
              {!isConfirmingLeave ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setConfirmLeaveId(team.id)}
                >
                  <LogOut className="size-3.5" />
                  Sair
                </Button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={leavingTeamId === team.id}
                    onClick={() => setConfirmLeaveId(null)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    disabled={leavingTeamId === team.id}
                    onClick={() => handleLeaveTeam(team.id)}
                  >
                    {leavingTeamId === team.id && (
                      <Loader2 className="size-3 animate-spin" />
                    )}
                    Confirmar saída
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {isConfirmingLeave && isCaptain && (
          <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {otherMembersCount === 0
              ? "Como você é o único integrante, sair irá encerrar esta equipe."
              : "Ao sair, a capitania será transferida automaticamente para o integrante mais antigo."}
          </p>
        )}

        {/* Lista de integrantes */}
        <div className="mt-3 flex flex-wrap gap-2">
          {team.team_members.map((member) => {
            const profile = member.profile;
            const displayName =
              profile?.full_name || profile?.username || "Jogador";
            const memberIsCaptain = member.user_id === team.captain_id;

            return (
              <Link
                key={member.id}
                href={profile ? `/perfil/${profile.username}` : "#"}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 py-1 pr-2.5 pl-1 text-xs transition-colors hover:bg-muted"
              >
                <Avatar size="sm" className="size-5">
                  <AvatarImage
                    src={profile?.avatar_url ?? undefined}
                    alt={displayName}
                  />
                  <AvatarFallback className="text-[10px]">
                    {getInitials(displayName) || "BG"}
                  </AvatarFallback>
                </Avatar>
                <span className="font-medium text-foreground">
                  @{profile?.username ?? "jogador"}
                </span>
                {memberIsCaptain && (
                  <Crown className="size-3 text-amber-600" />
                )}
              </Link>
            );
          })}
        </div>

        {/* Adicionar integrante */}
        {canManageMembers && (
          <form
            onSubmit={(e) => handleAddMember(team.id, e)}
            className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row"
          >
            <Input
              type="text"
              placeholder="Adicionar jogador por @username..."
              value={inviteInputs[team.id] ?? ""}
              onChange={(e) =>
                setInviteInputs((prev) => ({
                  ...prev,
                  [team.id]: e.target.value,
                }))
              }
              disabled={addingTeamId === team.id}
              className="h-8 text-xs"
            />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={addingTeamId === team.id}
              className="shrink-0"
            >
              {addingTeamId === team.id ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UserPlus className="size-3.5" />
              )}
              Adicionar
            </Button>
          </form>
        )}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="size-5 text-primary" />
            Grupos e Equipes
          </DialogTitle>
          <DialogDescription>
            Crie uma equipe com seu grupo de jogatina em Manaus para disputar as
            competições em grupo do ranking.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as "list" | "create")}
        >
          <TabsList className="w-full">
            <TabsTrigger value="list" className="flex-1">
              <Shield className="size-4" />
              Equipes ({teams.length})
            </TabsTrigger>
            <TabsTrigger value="create" className="flex-1">
              <Plus className="size-4" />
              Criar Equipe
            </TabsTrigger>
          </TabsList>

          <TabsContent value="list" className="mt-4 space-y-5">
            {teams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
                <Users className="mx-auto size-8 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  Nenhuma equipe cadastrada ainda
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Monte a primeira equipe da comunidade manauara e convide seus
                  parceiros de mesa.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-4"
                  onClick={() => setActiveTab("create")}
                >
                  <Plus className="size-4" />
                  Criar primeira equipe
                </Button>
              </div>
            ) : (
              <>
                {myTeams.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      Minhas Equipes ({myTeams.length})
                    </h3>
                    <div className="space-y-3">
                      {myTeams.map((team) => renderTeamCard(team))}
                    </div>
                  </div>
                )}

                {otherTeams.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      Equipes da Comunidade ({otherTeams.length})
                    </h3>
                    <div className="space-y-3">
                      {otherTeams.map((team) => renderTeamCard(team))}
                    </div>
                  </div>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="create" className="mt-4">
            {!currentUserId ? (
              <div className="rounded-xl border border-border bg-muted/30 p-6 text-center">
                <p className="text-sm font-medium text-foreground">
                  Entre na sua conta para criar uma equipe
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Você será definido automaticamente como capitão da equipe e
                  poderá convidar outros jogadores pelo @username.
                </p>
                <Link
                  href="/login"
                  className={buttonVariants({
                    variant: "default",
                    size: "sm",
                    className: "mt-4",
                  })}
                >
                  Fazer Login
                </Link>
              </div>
            ) : (
              <form onSubmit={handleCreateTeam} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="team-name">Nome da equipe *</Label>
                  <Input
                    id="team-name"
                    required
                    minLength={2}
                    maxLength={60}
                    placeholder="Ex.: Meeples do Rio Negro"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    disabled={isCreating}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="team-description">
                    Descrição / Lema (opcional)
                  </Label>
                  <Textarea
                    id="team-description"
                    rows={3}
                    maxLength={300}
                    placeholder="Conte um pouco sobre o grupo, bairro onde costumam jogar ou jogos favoritos..."
                    value={teamDescription}
                    onChange={(e) => setTeamDescription(e.target.value)}
                    disabled={isCreating}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setActiveTab("list")}
                    disabled={isCreating}
                  >
                    Voltar
                  </Button>
                  <Button type="submit" disabled={isCreating}>
                    {isCreating && <Loader2 className="size-4 animate-spin" />}
                    Criar Equipe
                  </Button>
                </div>
              </form>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
