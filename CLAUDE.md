# AprovaVídeo — Contexto para Claude Code

## O que é este projeto

Plataforma SaaS brasileira de **aprovação e revisão colaborativa de vídeos**.
Resolve o problema de editores freelancers, videomakers e agências que hoje
aprovam vídeos pelo WhatsApp — sem registro, sem controle de versões, sem prova.

**Diferencial central:** comprovante formal de aprovação com timestamp, IP e
hash do vídeo. O cliente final nunca cria conta.

---

## Stack

### Frontend (`apps/web`)
- **Framework:** Next.js 14 (App Router) + TypeScript
- **Estilos:** Tailwind CSS + shadcn/ui + Radix UI
- **Estado:** Zustand (global) + TanStack Query (server state)
- **Forms:** React Hook Form + Zod
- **Upload:** Uppy com protocolo TUS (tolerante a falhas)
- **Player:** HLS.js (streaming adaptativo)

### Backend (`apps/api`)
- **Framework:** NestJS + TypeScript
- **ORM:** Prisma + PostgreSQL
- **Cache:** Redis (sessions + filas)
- **Filas:** Bull (processamento de vídeo)
- **Auth:** JWT (15min) + Refresh Token (30 dias) + Google OAuth

### Infraestrutura
- **Vídeo:** AWS S3 (upload) → AWS MediaConvert (transcode HLS) → CloudFront (CDN)
- **E-mail:** SendGrid
- **Pagamentos:** Stripe / MercadoPago
- **Monitoramento:** Sentry + PostHog

### Monorepo
- **Ferramenta:** Turborepo
- **Packages compartilhados:** `@aprovavideo/shared-types` (interfaces TypeScript)

---

## Estrutura de pastas

```
aprovavideo/
├── apps/
│   ├── web/                    # Next.js frontend
│   │   └── src/
│   │       ├── app/            # App Router pages
│   │       │   ├── auth/       # login, cadastro
│   │       │   ├── dashboard/  # dashboard principal
│   │       │   ├── projetos/   # lista e detalhes
│   │       │   ├── configuracoes/
│   │       │   └── revisao/    # página pública do cliente
│   │       ├── components/
│   │       │   ├── ui/         # componentes base (shadcn)
│   │       │   ├── player/     # VideoPlayer + timeline
│   │       │   ├── comments/   # sistema de comentários
│   │       │   ├── project/    # cards, listas, formulários
│   │       │   ├── approval/   # modal de aprovação + comprovante
│   │       │   ├── upload/     # drop zone + progress
│   │       │   └── layout/     # Sidebar, Header, Providers
│   │       ├── lib/
│   │       │   ├── api/        # axios client + todos os endpoints
│   │       │   ├── auth/       # helpers de autenticação
│   │       │   └── utils/      # formatação, cn(), etc.
│   │       ├── hooks/          # useProject, useComments, useUpload...
│   │       ├── store/          # Zustand stores
│   │       └── types/          # tipos locais do frontend
│   │
│   └── api/                    # NestJS backend
│       ├── prisma/
│       │   ├── schema.prisma   # modelo do banco
│       │   └── seed.ts         # dados iniciais
│       └── src/
│           ├── modules/        # auth, users, projects, videos, comments, approvals, notifications
│           ├── common/         # guards, decorators, filters, pipes
│           ├── config/         # configurações de ambiente
│           └── database/       # migrations, seeds
│
└── packages/
    └── shared-types/           # interfaces TypeScript compartilhadas
        └── src/index.ts        # todos os tipos do domínio
```

---

## Modelos de dados principais

### User
- Planos: `starter` (3 proj, 5GB) | `pro` (15 proj, 50GB) | `agency` (∞, 200GB)
- Trial de 14 dias no Pro

### Project
- Status: `editing` → `reviewing` → `approved` | `late` | `archived`
- `reviewLinkToken`: token único para link público
- `maxRevisions` / `revisionsUsed`: controle contratual

### VideoVersion
- `versionNumber`: 1, 2, 3...
- `status`: `pending` → `processing` → `ready` | `failed`
- `fileHash`: SHA-256 para prova de imutabilidade na aprovação

### Comment
- `timestampSeconds`: ponto exato no vídeo
- `isEditorComment`: diferencia quem comentou
- Threading: `parentCommentId`

### Approval
- `certificateCode`: AV-2026-XXXXXX (código único)
- `videoHash`: hash do arquivo aprovado
- `ipAddress` + `userAgent`: rastreabilidade

---

## Fluxo principal

```
Editor cria projeto
  → faz upload do vídeo (TUS → S3 → MediaConvert → HLS)
  → gera link público (/revisao/[token])
  → envia link para o cliente (WhatsApp)

Cliente abre link (SEM cadastro)
  → assiste no player HLS
  → pausa → clica "Comentar" → timestamp capturado automaticamente
  → clica "Aprovar" → preenche nome + e-mail
  → sistema gera comprovante PDF (S3) → envia por e-mail para ambos
```

---

## Convenções de código

### Naming
- **Componentes React:** PascalCase (`VideoPlayer.tsx`)
- **Hooks:** camelCase com prefixo `use` (`useComments.ts`)
- **API routes (Next.js):** `route.ts` dentro de `app/api/`
- **NestJS:** módulos com sufixo (`auth.module.ts`, `auth.service.ts`)

### Commits (Conventional Commits)
```
feat(projects): adicionar controle de revisões
fix(player): corrigir seek em mobile Safari
docs(api): atualizar swagger do endpoint de aprovação
```

### Variáveis de ambiente
- Prefixo `NEXT_PUBLIC_` apenas para o que o browser precisa ver
- Nunca commitar `.env` — usar `.env.example`

---

## Comandos úteis

```bash
# Instalar dependências
npm install

# Iniciar banco e Redis (Docker)
docker compose up -d

# Rodar migrations do banco
npm run db:migrate

# Rodar em desenvolvimento (web + api juntos)
npm run dev

# Rodar apenas o frontend
cd apps/web && npm run dev

# Rodar apenas o backend
cd apps/api && npm run dev

# Prisma Studio (UI do banco)
npm run db:studio

# Type check em tudo
npm run type-check
```

---

## Próximos passos de desenvolvimento

**Ordem sugerida:**
1. `Providers.tsx` (QueryClient, ThemeProvider, Toaster)
2. Páginas de auth (login + cadastro com wizard)
3. Dashboard principal com lista de projetos
4. Formulário de criação de projeto
5. Upload de vídeo (Uppy + TUS)
6. Player com comentários e marcadores na timeline
7. Página pública de revisão (`/revisao/[token]`)
8. Modal de aprovação + geração de comprovante
9. Configurações da conta

**No backend:**
1. AuthModule (JWT + Google OAuth)
2. ProjectsModule (CRUD)
3. VideosModule (upload, processamento, S3)
4. CommentsModule
5. ApprovalsModule (comprovante PDF)
6. NotificationsModule (e-mail)
