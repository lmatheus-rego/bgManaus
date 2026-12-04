# GEMINI.md — Contrato de Arquitetura BG Manaus × LABG

Portal web da comunidade de **Board Games de Manaus/AM** e da **LABG (Liga Amazonense de Board Game)**, construído com **Next.js 15 (App Router)**, **TypeScript estrito**, **Tailwind CSS v4**, **shadcn/ui (Base UI)**, **Leaflet** e **Supabase** (Auth, PostgreSQL, Realtime e Storage), pronto para deploy na **Vercel**.

---

## 1. Idioma, Tema e Identidade Visual Regional

- **Idioma obrigatório:** 100% da interface do usuário, labels, placeholders, toasts, mensagens de erro e validações devem estar em **Português do Brasil (PT-BR)**.
- **Paleta Temática Escura Regional (Rio Negro, Floresta Amazônica & Ouro Solimões):**
  - Fundo principal: `#0B1210` (`--background`)
  - Cards: `#121C19` (`--card`)
  - Popovers: `#16231F` (`--popover`)
  - Primária (Floresta Esmeralda): `#10B981` (`--primary`)
  - Destaque (Ouro Amazônico): `#F59E0B` (`--accent-foreground` / badges LABG)
  - Bordas: `#233630` (`--border`)
  - Classes utilitárias regionais: `.bg-marajoara-subtle`, `.bg-encontro-aguas`, `.animate-page-enter`.
- **Bairros de Manaus:** Sempre importe `MANAUS_NEIGHBORHOODS`, `MANAUS_ZONES_AND_NEIGHBORHOODS`, `normalizeNeighborhood` e `getNeighborhoodCoords` de `@/lib/constants/manaus` (63 bairros oficiais agrupados em 6 zonas + aliases de compatibilidade). Nunca duplique a lista de bairros.

---

## 2. Estrutura de Pastas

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
│   │   ├── manaus.ts                # 63 bairros de Manaus, coordenadas, GAME_TABLE_SAFE_COLUMNS, labels PT-BR
│   │   └── avatars.ts               # 12 avatares regionais vetoriais SVG (custo zero no Storage)
│   ├── supabase/
│   │   ├── client.ts                # createClient() browser + isSupabaseConfigured()
│   │   ├── server.ts                # createClient() server SSR + createAdminClient()
│   │   └── profile.ts               # getCurrentUserAndProfile() (auto-heal) + getMyPrivateAddress()
│   └── utils/
│       └── image-optimizer.ts       # Otimização client-side para WebP (avatars 256px, fotos 1200px)
├── components/
│   ├── ui/                          # shadcn/ui (Base UI)
│   ├── layout/                      # AppShell (estilo portal Ludopedia), NavigationProgress, PlayerAvatar
│   ├── map/                         # ManausMap (Leaflet dark carregado dinamicamente)
│   ├── games/                       # GameSearchCombobox + modal cadastro manual
│   ├── home/                        # HomeTablesSection (assentos + mapa) e HomeRankingCard (LABG)
│   ├── mesas/                       # Mesas, TableSeatingDiagram e chat realtime
│   ├── bazar/                       # Vitrine, modal anúncio (WebP), chat privado
│   ├── ranking/                     # Ranking mensal/anual LABG, pódio, equipes, admin
│   ├── eventos/                     # Mural e criação de eventos
│   ├── lugares/                     # Vitrine de lojas/luderias, solicitação e painel admin
│   └── perfil/                      # Perfil completo, edição (avatares/endereço privado), ludoteca
├── actions/
│   ├── auth.ts                      # Login, cadastro e logout
│   ├── games.ts                     # Cadastro manual de jogo
│   ├── mesas.ts                     # Server Actions de mesas e chat da mesa
│   ├── bazar.ts                     # Server Actions de bazar e mensagens privadas
│   ├── competicoes.ts               # Server Actions de equipes, competições LABG, ranking e eventos
│   ├── lugares.ts                   # Server Actions de lugares (solicitação e moderação admin)
│   └── perfil.ts                    # Server Actions de perfil completo, endereço privado e ludoteca
├── app/
│   ├── globals.css
│   ├── layout.tsx                   # RootLayout PT-BR + NavigationProgress + Toaster (dark)
│   ├── auth/callback/route.ts
│   ├── api/games/search/route.ts    # Cache local + Ludopedia + api.theboardgamedb.com/v1/search
│   ├── (auth)/                      # /login, /cadastro
│   └── (app)/
│       ├── layout.tsx               # AppShell com getCurrentUserAndProfile()
│       ├── page.tsx                 # Portal Home (Eventos, Mesas com assentos/mapa, Bazar, Lugares, LABG)
│       ├── mesas/                   # /mesas, /mesas/nova, /mesas/[id]
│       ├── bazar/                   # /bazar
│       ├── mensagens/               # /mensagens
│       ├── ranking/                 # /ranking (LABG Mensal e Anual)
│       ├── eventos/                 # /eventos
│       ├── lugares/                 # /lugares (Venda, Aluguel & Luderias em Manaus)
│       ├── admin/
│       │   ├── competicoes/         # /admin/competicoes (admin & organizer)
│       │   └── lugares/             # /admin/lugares (exclusivo admin)
│       ├── meu-perfil/              # /meu-perfil
│       └── perfil/[username]/       # /perfil/[username]
└── supabase/
    └── migrations/
        ├── 0001_initial_schema.sql  # Schema inicial, views, RPC, RLS e Storage
        └── 0002_evolution_schema.sql # Perfil completo, endereço privado, mesas flexíveis, venues e seed
```

---

## 3. Convenções Técnicas Obrigatórias

1. **Server Components por padrão:** Todas as páginas em `app/(app)/**` devem ser Server Components com `export const dynamic = "force-dynamic";`. Use `"use client"` apenas onde houver estado interativo, uploads Storage, mapa Leaflet ou assinaturas Realtime.
2. **Server Actions para mutações:** Validação com `zod` v4 (`.issues[0]?.message`), checagem de `supabase.auth.getUser()`, `revalidatePath(...)` e retorno `ActionResult<T>`.
3. **Privacidade Crítica de Endereço:**
   - Em `game_tables`, o `SELECT` em `full_address` é **REVOGADO** para `anon` e `authenticated`.
   - **NUNCA** use `.select("*")` em `game_tables`. Use sempre `.select(GAME_TABLE_SAFE_COLUMNS)`.
   - Para obter o endereço privado/condicional na página `/mesas/[id]`, chame `await supabase.rpc("get_table_address", { p_table_id: id })`.
   - O endereço padrão do perfil do jogador fica isolado em `profile_private_data` com RLS restrito a `auth.uid() = user_id` e serve apenas como preenchimento rápido opcional ao criar mesas.
4. **shadcn/ui baseado em `@base-ui/react`:**
   - `Button`, `DialogTrigger`, `DropdownMenuTrigger` e `DialogClose` **NÃO** possuem prop `asChild`. Use `render={<Link href="..." />}` ou `render={<Button ... />}` (ou estilize `<Link className={buttonVariants(...)}>`).
   - `Select`: `onValueChange` recebe `(value: string | null) => ...`; sempre trate `null`.
5. **Buckets Supabase Storage (públicos) & Otimização:**
   - `avatars` (otimizado para 256×256 WebP sobrescrevendo `${user.id}/avatar.webp`),
   - `used-games` (otimizado para max 1200px WebP),
   - `event-banners` (otimizado para max 1200px WebP),
   - `venue-images` (otimizado para max 1200px WebP).
   - Sempre salve arquivos sob o prefixo do usuário: `${user.id}/...`.
6. **TypeScript Estrito:** Zero `any`, zero `@ts-ignore`, zero erros em `npx tsc --noEmit`, `npm run lint` e `npm run build`.
