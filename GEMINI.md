# GEMINI.md — Contrato de Arquitetura BG Manaus

Aplicação web da comunidade de **Board Games de Manaus/AM**, construída com **Next.js 15 (App Router)**, **TypeScript estrito**, **Tailwind CSS v4**, **shadcn/ui (Base UI)** e **Supabase** (Auth, PostgreSQL, Realtime e Storage), pronta para deploy na **Vercel**.

---

## 1. Idioma, Tema e Identidade Visual

- **Idioma obrigatório:** 100% da interface do usuário, labels, placeholders, toasts, mensagens de erro e validações devem estar em **Português do Brasil (PT-BR)**.
- **Paleta Temática (Amazônia & Tabuleiro):**
  - Primária (Amazônia Emerald): `#0F5132` (`--primary`)
  - Secundária / Destaque (Âmbar Dourado): `#D97706` (`--accent` / `--chart-2`)
  - Superfície Principal: `#FAFAF8` (`--background`)
  - Cards e Popovers: `#FFFFFF` (`--card`)
  - Bordas: `#E7E5E4` (`--border`)
- **Bairros de Manaus:** Sempre importe `MANAUS_NEIGHBORHOODS` de `@/lib/constants/manaus`. Nunca duplique a lista de bairros.

---

## 2. Estrutura de Pastas e Fronteiras de Módulos

```text
bgManaus/
├── GEMINI.md
├── .env.example
├── middleware.ts
├── next.config.ts
├── types/
│   └── database.ts                  # Tipos TypeScript estritos (Database, tabelas, views, ActionResult)
├── lib/
│   ├── constants/
│   │   └── manaus.ts                # MANAUS_NEIGHBORHOODS, GAME_TABLE_SAFE_COLUMNS, labels PT-BR
│   ├── supabase/
│   │   ├── client.ts                # createClient() browser + isSupabaseConfigured()
│   │   └── server.ts                # createClient() server SSR + createAdminClient()
│   └── utils.ts                     # cn() helper
├── components/
│   ├── ui/                          # shadcn/ui (Base UI)
│   ├── layout/                      # AppShell (Topbar Desktop + Bottom Nav Mobile)
│   ├── games/
│   │   └── game-search-combobox.tsx # <GameSearchCombobox /> + modal cadastro manual
│   ├── mesas/                       # [Worker 1] Componentes de mesas e chat realtime
│   ├── bazar/                       # [Worker 2] Vitrine, modal anúncio, chat privado
│   ├── ranking/                     # [Worker 3] Ranking mensal/anual, pódio, equipes, admin
│   ├── eventos/                     # [Worker 3] Mural e criação de eventos
│   └── perfil/                      # [Worker 4] Perfil, edição, ludoteca em abas
├── actions/
│   ├── auth.ts                      # Login, cadastro e logout
│   ├── games.ts                     # Cadastro manual de jogo
│   ├── mesas.ts                     # [Worker 1] Server Actions de mesas e chat da mesa
│   ├── bazar.ts                     # [Worker 2] Server Actions de bazar e mensagens privadas
│   ├── competicoes.ts               # [Worker 3] Server Actions de equipes, competições, ranking e eventos
│   └── perfil.ts                    # [Worker 4] Server Actions de perfil e ludoteca
├── app/
│   ├── globals.css
│   ├── layout.tsx                   # RootLayout PT-BR + Toaster (sonner)
│   ├── auth/callback/route.ts
│   ├── api/games/search/route.ts    # Cache local + Ludopedia + TheBoardGameDB (PT-BR)
│   ├── (auth)/
│   │   ├── layout.tsx
│   │   ├── login/page.tsx
│   │   └── cadastro/page.tsx
│   └── (app)/
│       ├── layout.tsx               # AppShell autenticado/público
│       ├── page.tsx                 # [Worker 4] Dashboard Home /
│       ├── mesas/                   # [Worker 1] /mesas, /mesas/nova, /mesas/[id]
│       ├── bazar/                   # [Worker 2] /bazar
│       ├── mensagens/               # [Worker 2] /mensagens
│       ├── ranking/                 # [Worker 3] /ranking
│       ├── eventos/                 # [Worker 3] /eventos
│       ├── admin/competicoes/       # [Worker 3] /admin/competicoes
│       ├── meu-perfil/              # [Worker 4] /meu-perfil
│       └── perfil/[username]/       # [Worker 4] /perfil/[username]
└── supabase/
    └── migrations/
        └── 0001_initial_schema.sql  # Schema completo, views, RPC, RLS e Storage
```

---

## 3. Convenções Técnicas Obrigatórias

1. **Server Components por padrão:** Todas as páginas em `app/(app)/**` devem ser Server Components com `export const dynamic = "force-dynamic";` (para evitar falhas de prerender quando não há `.env` no build). Use `"use client"` apenas em componentes com estado interativo, uploads Storage ou assinaturas Realtime.
2. **Server Actions para mutações:** Todas as mutações em banco passam por `actions/*.ts` com `"use server"`, validando payload com `zod` (v4: use `.issues[0]?.message` para mensagens de erro), verificando `supabase.auth.getUser()`, chamando `revalidatePath(...)` e retornando `ActionResult<T>`.
3. **Privacidade Crítica de Endereço em `game_tables`:**
   - A tabela `game_tables` possui `SELECT` na coluna `full_address` **REVOGADO** para `anon` e `authenticated`.
   - **NUNCA** use `.select("*")` em `game_tables` (causa erro de permissão no PostgreSQL).
   - **SEMPRE** use `.select(GAME_TABLE_SAFE_COLUMNS)` (de `@/lib/constants/manaus`).
   - Para exibir o endereço completo na página `/mesas/[id]`, chame `await supabase.rpc("get_table_address", { p_table_id: id })`.
4. **shadcn/ui baseado em `@base-ui/react`:**
   - `Button`, `DialogTrigger`, `DropdownMenuTrigger` e `DialogClose` **NÃO** possuem prop `asChild`. Use `render={<Link href="..." />}` ou `render={<Button ... />}` (ou estilize `<Link className={buttonVariants(...)}>`).
   - `Select`: `onValueChange` recebe `(value: string | null) => ...`; sempre trate `null` (ex.: `if (value) setState(value)`).
   - Importe `cn` de `@/lib/utils`.
5. **Buckets Supabase Storage (públicos):**
   - `avatars` (avatares de perfil)
   - `used-games` (fotos de anúncios no bazar)
   - `event-banners` (banners de eventos da comunidade)
   - Sempre salve arquivos sob o prefixo do usuário: `${user.id}/${Date.now()}-${filenameSanitized}`.
6. **TypeScript Estrito:** Zero `any`, zero `@ts-ignore`, zero erros em `npx tsc --noEmit` e `npm run build`.
