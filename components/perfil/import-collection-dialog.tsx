"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  Unlink,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  disconnectLudopediaAction,
  importCollectionBatchAction,
  syncLudopediaCollectionAction,
  type ImportCollectionItemInput,
} from "@/actions/ludopedia";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface LudopediaConnectionSummary {
  username: string | null;
  lastSyncedAt: string | null;
}

interface ImportCollectionDialogProps {
  ludopediaOAuthEnabled?: boolean;
  ludopediaConnection?: LudopediaConnectionSummary | null;
}

type DefaultCategory = "owned" | "want_to_play" | "favorite";

const CATEGORY_LABELS: Record<DefaultCategory, string> = {
  owned: "Tenho na Coleção",
  want_to_play: "Quero Jogar",
  favorite: "Favoritos",
};

function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isTruthyFlag(val: string | undefined): boolean {
  if (!val) return false;
  const norm = val.trim().toLowerCase();
  return (
    norm === "1" ||
    norm === "true" ||
    norm === "sim" ||
    norm === "yes" ||
    norm === "s" ||
    norm === "y" ||
    norm === "x"
  );
}

function cleanPlainLine(line: string): string {
  return line
    .replace(/^[-*•\d.)\s]+/, "")
    .replace(/\s*\(\d{4}\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseCollectionText(
  rawText: string,
  defaultCategory: DefaultCategory
): ImportCollectionItemInput[] {
  const lines = rawText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const semicolonCount = (firstLine.match(/;/g) ?? []).length;
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const delimiter = semicolonCount > commaCount ? ";" : ",";
  const looksLikeCsv =
    lines.length >= 2 && (semicolonCount > 0 || commaCount > 0);

  if (looksLikeCsv) {
    const headerCells = parseCsvLine(firstLine, delimiter).map((h) =>
      h.toLowerCase()
    );
    const titleIdx = headerCells.findIndex((h) =>
      [
        "nm_jogo",
        "jogo",
        "nome",
        "title",
        "objectname",
        "name",
        "titulo",
        "título",
      ].includes(h)
    );

    if (titleIdx !== -1) {
      const ownIdx = headerCells.findIndex((h) =>
        ["tenho", "own", "fl_tem", "colecao", "coleção"].includes(h)
      );
      const wishIdx = headerCells.findIndex((h) =>
        ["quero jogar", "wishlist", "fl_quer", "desejo"].includes(h)
      );
      const favIdx = headerCells.findIndex((h) =>
        ["favorito", "favorite", "fl_favorito"].includes(h)
      );
      const statusIdx = headerCells.findIndex((h) =>
        ["status", "lista", "categoria"].includes(h)
      );

      const parsed: ImportCollectionItemInput[] = [];
      for (const rowLine of lines.slice(1)) {
        const cols = parseCsvLine(rowLine, delimiter);
        const title = cleanPlainLine(cols[titleIdx] ?? "");
        if (!title || title.length < 2) continue;

        const statusRaw =
          statusIdx !== -1 ? (cols[statusIdx] ?? "").toLowerCase() : "";

        const isOwned =
          ownIdx !== -1
            ? isTruthyFlag(cols[ownIdx])
            : statusRaw.includes("tenho") ||
                statusRaw.includes("cole") ||
                statusRaw.includes("own")
              ? true
              : defaultCategory === "owned";

        const wantToPlay =
          wishIdx !== -1
            ? isTruthyFlag(cols[wishIdx])
            : statusRaw.includes("quero") ||
                statusRaw.includes("wish") ||
                statusRaw.includes("desejo")
              ? true
              : defaultCategory === "want_to_play";

        const isFavorite =
          favIdx !== -1
            ? isTruthyFlag(cols[favIdx])
            : statusRaw.includes("fav")
              ? true
              : defaultCategory === "favorite";

        parsed.push({
          title,
          isOwned: isOwned || (!wantToPlay && !isFavorite),
          wantToPlay,
          isFavorite,
        });
      }

      if (parsed.length > 0) return parsed;
    }
  }

  // Fallback para lista simples (1 jogo por linha — ex.: copiado da Ludopedia)
  const ignoredHeadings = new Set([
    "minha coleção",
    "minha colecao",
    "coleção",
    "colecao",
    "quero jogar",
    "favoritos",
    "jogos",
    "board games",
  ]);

  return lines
    .map((line) => cleanPlainLine(line))
    .filter((title) => {
      if (title.length < 2 || title.length > 140) return false;
      if (/^r\$\s*[\d.,]+$/i.test(title)) return false;
      if (/^\d+\s*(jogos|itens|páginas?)$/i.test(title)) return false;
      if (ignoredHeadings.has(title.toLowerCase())) return false;
      return true;
    })
    .map((title) => ({
      title,
      isOwned: defaultCategory === "owned",
      wantToPlay: defaultCategory === "want_to_play",
      isFavorite: defaultCategory === "favorite",
    }));
}

function formatSyncedDate(iso: string | null): string {
  if (!iso) return "Nunca sincronizado";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Manaus",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ImportCollectionDialog({
  ludopediaOAuthEnabled = false,
  ludopediaConnection = null,
}: ImportCollectionDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"list" | "oauth">("list");
  const [rawText, setRawText] = useState("");
  const [defaultCategory, setDefaultCategory] =
    useState<DefaultCategory>("owned");
  const [removedTitles, setRemovedTitles] = useState<string[]>([]);
  const [isImporting, startImport] = useTransition();
  const [isSyncing, startSync] = useTransition();

  const parsedItems = useMemo(() => {
    const items = parseCollectionText(rawText, defaultCategory);
    const removedSet = new Set(removedTitles);
    const seen = new Set<string>();
    return items.filter((item) => {
      const norm = item.title.toLowerCase();
      if (removedSet.has(norm) || seen.has(norm)) return false;
      seen.add(norm);
      return true;
    });
  }, [rawText, defaultCategory, removedTitles]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setRemovedTitles([]);
      setRawText(content);
      toast.success(`Arquivo "${file.name}" carregado para pré-visualização.`);
    } catch {
      toast.error("Não foi possível ler o arquivo selecionado.");
    } finally {
      e.target.value = "";
    }
  }

  function handleImportBatch() {
    if (parsedItems.length === 0) {
      toast.error("Cole uma lista de jogos ou carregue um arquivo CSV primeiro.");
      return;
    }

    startImport(async () => {
      const batch = parsedItems.slice(0, 250);
      const result = await importCollectionBatchAction(batch);
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      const summary = result.data;
      toast.success(
        `${summary.importedCount} ${
          summary.importedCount === 1
            ? "jogo importado"
            : "jogos importados"
        } para sua ludoteca!`,
        {
          description:
            summary.createdGamesCount > 0
              ? `${summary.createdGamesCount} novos títulos catalogados automaticamente.`
              : undefined,
        }
      );

      setRawText("");
      setRemovedTitles([]);
      setOpen(false);
      router.refresh();
    });
  }

  function handleOAuthSync() {
    startSync(async () => {
      const result = await syncLudopediaCollectionAction();
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `Sincronização concluída! ${result.data.importedCount} jogos atualizados da sua conta Ludopedia.`
      );
      setOpen(false);
      router.refresh();
    });
  }

  function handleDisconnect() {
    startSync(async () => {
      const result = await disconnectLudopediaAction();
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Conta da Ludopedia desconectada.");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button type="button" variant="outline" size="sm" className="gap-1.5" />
        }
      >
        <Download className="size-4 text-primary" />
        Importar da Ludopedia
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-5 text-primary" />
            Importar Coleção da Ludopedia
          </DialogTitle>
          <DialogDescription>
            Traga sua estante para o Mesa Aberta Manaus em segundos colando sua
            lista, enviando CSV ou via conexão oficial OAuth da Ludopedia.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            if (v === "list" || v === "oauth") setActiveTab(v);
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="list" className="gap-1.5 text-xs sm:text-sm">
              <Upload className="size-3.5" />
              CSV ou Colar Lista
            </TabsTrigger>
            <TabsTrigger value="oauth" className="gap-1.5 text-xs sm:text-sm">
              <Link2 className="size-3.5" />
              Conexão Automática
            </TabsTrigger>
          </TabsList>

          {/* Aba 1: CSV ou Lista de Nomes (funciona imediatamente) */}
          <TabsContent value="list" className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="collection-csv">Enviar arquivo CSV / TXT</Label>
                <label
                  htmlFor="collection-csv"
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <Upload className="size-4 text-primary" />
                  Selecionar .csv ou .txt
                </label>
                <input
                  id="collection-csv"
                  type="file"
                  accept=".csv,.txt,text/csv,text/plain"
                  onChange={handleFileSelect}
                  disabled={isImporting}
                  className="hidden"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Destino padrão dos jogos</Label>
                <Select
                  value={defaultCategory}
                  onValueChange={(val) => {
                    if (
                      val === "owned" ||
                      val === "want_to_play" ||
                      val === "favorite"
                    ) {
                      setDefaultCategory(val);
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {CATEGORY_LABELS[defaultCategory]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="owned">Tenho na Coleção</SelectItem>
                    <SelectItem value="want_to_play">Quero Jogar</SelectItem>
                    <SelectItem value="favorite">Favoritos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="collection-paste">
                Ou cole a lista de jogos (1 título por linha)
              </Label>
              <Textarea
                id="collection-paste"
                rows={6}
                value={rawText}
                onChange={(e) => {
                  setRemovedTitles([]);
                  setRawText(e.target.value);
                }}
                placeholder={
                  "Exemplo:\nCatan\nTicket to Ride\nAzul\nDungeons & Dragons 5ª Edição\nTerraforming Mars"
                }
                disabled={isImporting}
              />
              <p className="text-[11px] text-muted-foreground">
                Aceita CSV da Ludopedia/Ludohall/BGG ou texto simples copiado da
                sua página de coleção (até 250 jogos por envio).
              </p>
            </div>

            {/* Prévia */}
            <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Jogos detectados: {parsedItems.length}
                  {parsedItems.length > 250 && " (enviaremos os 250 primeiros)"}
                </span>
                {parsedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawText("");
                      setRemovedTitles([]);
                    }}
                    className="text-[11px] font-medium text-muted-foreground hover:text-destructive"
                  >
                    Limpar tudo
                  </button>
                )}
              </div>

              {parsedItems.length > 0 ? (
                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pt-1">
                  {parsedItems.slice(0, 60).map((item) => (
                    <Badge
                      key={item.title}
                      variant="secondary"
                      className="gap-1 pr-1 text-[11px]"
                    >
                      <span className="max-w-44 truncate">{item.title}</span>
                      <button
                        type="button"
                        aria-label={`Remover ${item.title}`}
                        onClick={() =>
                          setRemovedTitles((prev) => [
                            ...prev,
                            item.title.toLowerCase(),
                          ])
                        }
                        className="rounded p-0.5 hover:bg-destructive/20 hover:text-destructive"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </Badge>
                  ))}
                  {parsedItems.length > 60 && (
                    <Badge variant="outline" className="text-[11px]">
                      +{parsedItems.length - 60} jogos na fila
                    </Badge>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Cole os títulos acima ou carregue um CSV para visualizar aqui.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isImporting}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleImportBatch}
                disabled={isImporting || parsedItems.length === 0}
                className="gap-1.5"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Importando e catalogando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-4" />
                    Importar {Math.min(parsedItems.length, 250)} Jogos
                  </>
                )}
              </Button>
            </div>
          </TabsContent>

          {/* Aba 2: OAuth Oficial Ludopedia */}
          <TabsContent value="oauth" className="mt-4 space-y-4">
            {ludopediaConnection ? (
              <div className="space-y-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="size-4" />
                      Conta Ludopedia Conectada
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Usuário:{" "}
                      <strong className="text-foreground">
                        {ludopediaConnection.username || "Autorizado via OAuth"}
                      </strong>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Última sincronização:{" "}
                      {formatSyncedDate(ludopediaConnection.lastSyncedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={handleOAuthSync}
                    disabled={isSyncing}
                    className="gap-1.5"
                  >
                    {isSyncing ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <RefreshCw className="size-4" />
                    )}
                    Sincronizar Coleção Agora
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDisconnect}
                    disabled={isSyncing}
                    className="gap-1.5"
                  >
                    <Unlink className="size-4" />
                    Desconectar
                  </Button>
                </div>
              </div>
            ) : ludopediaOAuthEnabled ? (
              <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4">
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-foreground">
                    Sincronização direta via OAuth Ludopedia
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Autorize sua conta na Ludopedia para puxarmos sua coleção
                    (&ldquo;Tenho&rdquo;, &ldquo;Quero Jogar&rdquo; e
                    &ldquo;Favoritos&rdquo;) diretamente para o seu perfil sem
                    precisar digitar jogo por jogo.
                  </p>
                </div>

                <a
                  href="/api/ludopedia/connect"
                  className={cn(
                    buttonVariants({ variant: "default" }),
                    "gap-2"
                  )}
                >
                  <Link2 className="size-4" />
                  Conectar Conta da Ludopedia
                </a>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <div className="space-y-1.5 text-xs leading-relaxed text-amber-950/90 dark:text-amber-100/90">
                    <p className="font-bold">
                      Integração OAuth da Ludopedia aguarda credenciais do app
                    </p>
                    <p>
                      A Ludopedia bloqueia leitura pública automática de perfis
                      (Cloudflare) e só libera a API{" "}
                      <code>/api/v1/colecao</code> mediante parceria OAuth (
                      <code>LUDOPEDIA_APP_ID</code> e{" "}
                      <code>LUDOPEDIA_APP_KEY</code> configurados na Vercel).
                    </p>
                    <p>
                      Enquanto a chave oficial não é liberada pela equipe da
                      Ludopedia, você já pode importar toda sua coleção em
                      segundos pela aba <strong>CSV ou Colar Lista</strong>.
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveTab("list")}
                  className="gap-1.5"
                >
                  <Upload className="size-3.5" />
                  Importar por Lista ou CSV agora
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
