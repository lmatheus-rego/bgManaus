# GEMINI.md — Contrato de Arquitetura Mesa Aberta Manaus × LABG

Portal web da comunidade de **Board Games e RPG de Manaus/AM** em parceria com a **LABG (Liga Amazonense de Board Game)**, construído com **Next.js 15 (App Router)**, **TypeScript estrito**, **Tailwind CSS v4**, **shadcn/ui (Base UI)** e **Supabase** (Auth Email + Google OAuth, PostgreSQL, Realtime e Storage), pronto para deploy na **Vercel**.

---

## 1. Idioma, Tema e Identidade Visual Regional

- **Marca:** **Mesa Aberta Manaus** (Board Games & RPG • Manaus/AM).
- **Idioma obrigatório:** 100% da interface do usuário, labels, placeholders, toasts, mensagens de erro e validações devem estar em **Português do Brasil (PT-BR)**.
- **Paleta Temática Regional — Bandeira do Amazonas (Claro Padrão + Modo Escuro alternável):**
  - **Modo Claro (padrão):** Fundo branco gelo `#F8FAFC`, cards `#FFFFFF`, bordas `#E2E8F0`, primária Vermelho Amazonas `#C8102E`, contrastes discretos em Azul `#1E3A8A`.
  - **Modo Escuro (toggle):** Fundo azul-noturno `#0C1220`, cards `#131C2E`, bordas `#253451`, primária `#E5253F`, destaque azul suave `#BFDBFE`.
  - Logo oficial LABG: `public/logo-mesa-aberta.png` e favicon `app/icon.png`.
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
│   │   ├── manaus.ts                # 63 bairros, coordenadas, GAME_TABLE_SAFE_COLUMNS, categorias RPG/BG
│   │   ├── avatars.ts               # 12 avatares regionais vetoriais SVG (custo zero no Storage)
│   │   └── games-seed.ts            # Catálogo embutido (26 Board Games + 10 sistemas RPG PT-BR)
│   ├── supabase/
│   │   ├── client.ts                # createClient() browser + isSupabaseConfigured()
│   │   ├── server.ts                # createClient() server SSR + createAdminClient()
│   │   └── profile.ts               # getCurrentUserAndProfile() (auto-heal) + getMyPrivateAddress()
│   ├── email/
│   │   └── notifications.ts         # Notificações no site (individuais + broadcast comunitário) e e-mail via Resend API
│   └── utils/
│       ├── image-optimizer.ts       # Otimização client-side para WebP (avatars 256px, fotos 1200px)
│       ├── play-timer-storage.ts    # Estado persistente do cronômetro de partida (localStorage)
│       └── player-match.ts          # Motor de compatibilidade (Match) por horários, gostos (Versátil) e jogos
├── components/
│   ├── ui/                          # shadcn/ui (Base UI)
│   ├── auth/                        # GoogleAuthButton (OAuth Google para login e cadastro)
│   ├── layout/                      # AppShell (Portal Ludopedia, apelido+avatar, ThemeToggle, NotificationBell), BrandLogo, ThemeProvider, NavigationProgress, PlayerAvatar
│   ├── games/                       # GameSearchCombobox (Portal body + auto-persistência + modal manual BG/RPG)
│   ├── home/                        # HomeHeroCarousel, HomeMatchesSection (Mesas Abertas + Jogadores), HomeTablesSection e HomeRankingCard (LABG)
│   ├── mesas/                       # Mesas (BG/RPG, jogo em aberto, data a definir), TableSeatingDiagram e chat realtime
│   ├── match/                       # PlayerMatchHub (matches segregados entre Mesas Abertas e Jogadores)
│   ├── partidas/                    # PartidasHub (cronômetro ao vivo estilo Ludohall + diário) e FloatingTimerBar
│   ├── bazar/                       # Vitrine, modal anúncio (WebP), chat privado
│   ├── ranking/                     # Ranking mensal/anual LABG, pódio, equipes, admin
│   ├── eventos/                     # Mural e criação de eventos
│   ├── lugares/                     # Vitrine de lojas/luderias/RPG, solicitação e painel admin
│   └── perfil/                      # Perfil completo (horários, preferências simplificadas + Versátil), ludoteca
├── actions/
│   ├── auth.ts                      # Login, cadastro e logout
│   ├── games.ts                     # ensureGameInCatalogAction + cadastro manual BG/RPG
│   ├── mesas.ts                     # Server Actions de mesas (jogo opcional, categoria RPG/BG, notificações) e chat
│   ├── partidas.ts                  # Server Actions do diário de partidas com cronômetro
│   ├── bazar.ts                     # Server Actions de bazar, mensagens privadas e notificações
│   ├── notifications.ts             # Marcar notificações como lidas
│   ├── competicoes.ts               # Server Actions de equipes, competições LABG, ranking e eventos
│   ├── lugares.ts                   # Server Actions de lugares (solicitação e moderação admin)
│   └── perfil.ts                    # Server Actions de perfil completo (com apelido), endereço privado e ludoteca
├── app/
│   ├── globals.css
│   ├── icon.png                     # Favicon PNG oficial Mesa Aberta Manaus
│   ├── layout.tsx                   # RootLayout PT-BR + ThemeProvider (claro padrão) + NavigationProgress + Toaster
│   ├── auth/callback/route.ts       # OAuth / PKCE callback com auto-heal de perfil
│   ├── api/
│   │   └── games/search/route.ts    # Exclusivo Ludopedia (com LUDOPEDIA_ACCESS_TOKEN) ou fallback BGDB/seed deduplicado
│   ├── (auth)/                      # /login, /cadastro (Email + Google)
│   └── (app)/
│       ├── layout.tsx               # AppShell com getCurrentUserAndProfile()
│       ├── page.tsx                 # Portal Home (Carrossel Eventos, Mesas BG/RPG com assentos, Ranking LABG, Bazar, Lugares)
│       ├── mesas/                   # /mesas, /mesas/nova, /mesas/[id]
│       ├── match/                   # /match (Match de Jogadores por horários, gostos e jogos)
│       ├── partidas/                # /partidas (Diário de Partidas & Cronômetro ao Vivo)
│       ├── bazar/                   # /bazar
│       ├── mensagens/               # /mensagens
│       ├── ranking/                 # /ranking (LABG Mensal e Anual)
│       ├── eventos/                 # /eventos
│       ├── lugares/                 # /lugares (Venda, Aluguel, Luderias & RPG em Manaus)
│       ├── admin/
│       │   ├── competicoes/         # /admin/competicoes (admin & organizer)
│       │   └── lugares/             # /admin/lugares (exclusivo admin)
│       ├── meu-perfil/              # /meu-perfil
│       └── perfil/[username]/       # /perfil/[username]
└── supabase/
    └── migrations/
        ├── 0001_initial_schema.sql  # Schema inicial, views, RPC, RLS e Storage
        ├── 0002_evolution_schema.sql # Perfil completo, endereço privado, mesas flexíveis, venues e seed
        ├── 0003_mesa_aberta_rpg.sql # Categoria BG/RPG e decide_on_spot em game_tables + seed RPG
        ├── 0004_fix_grants_and_permissions.sql # GRANTs completos no schema public, backfill de profiles e consolidação idempotente
        ├── 0005_notifications.sql   # Tabela notifications, RLS, Realtime e GRANTs
        ├── 0006_notifications_broadcast.sql # Tipos new_table e new_bazar_item no sininho (notificação comunitária)
        ├── 0007_play_sessions_and_ludopedia.sql # Diário de partidas (play_sessions e play_session_players)
        ├── 0008_table_date_tbd.sql # Campo date_tbd e scheduled_at opcional em game_tables ("Data a definir")
        ├── 0009_venues_manaus_catalog.sql # Catálogo deduplicado de 13 lugares e luderias em Manaus
        └── 0010_labg_admin_and_event_media.sql # Role labg_admin (Administrador LABG), galeria/anexos em eventos e promoção Luyendyk
```

---

## 3. Convenções Técnicas Obrigatórias

1. **Server Components por padrão:** Todas as páginas em `app/(app)/**` devem ser Server Components com `export const dynamic = "force-dynamic";`. Use `"use client"` apenas onde houver estado interativo, uploads Storage ou assinaturas Realtime.
2. **Server Actions para mutações:** Validação com `zod` v4 (`.issues[0]?.message`), checagem de `supabase.auth.getUser()`, `revalidatePath(...)` e retorno `ActionResult<T>`.
3. **Privacidade Crítica de Endereço:**
   - Em `game_tables`, o `SELECT` em `full_address` é **REVOGADO** para `anon` e `authenticated`.
   - **NUNCA** use `.select("*")` em `game_tables`. Use sempre `.select(GAME_TABLE_SAFE_COLUMNS)` (ou `GAME_TABLE_BASE_COLUMNS`).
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
6. **TypeScript Estrito:** Zero `any`, zero `@ts-ignore`, zero erros em `npx tsc --noEmit` e `npm run lint`.
