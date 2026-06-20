# Deploy — AprovaVídeo

Stack: Next.js (Vercel) + NestJS (Railway) + PostgreSQL (Railway) + Redis (Railway)

---

## 1. Pré-requisitos

- Conta no [GitHub](https://github.com) com o repositório criado
- Conta no [Vercel](https://vercel.com)
- Conta no [Railway](https://railway.app)
- Conta AWS (S3 + CloudFront + MediaConvert já configurados)
- Conta SendGrid (chave de API)
- Conta Stripe (chave secreta + webhook secret + price IDs)

---

## 2. Subir o código para o GitHub

```bash
cd aprovavideo-starter
git init
git add .
git commit -m "feat: initial commit — AprovaVídeo v1"
git remote add origin https://github.com/SEU_USUARIO/aprovavideo.git
git push -u origin main
```

---

## 3. Railway — API + banco + Redis

### 3.1 Criar projeto

1. Acesse [railway.app](https://railway.app) → **New Project**
2. Escolha **Deploy from GitHub repo** → selecione `aprovavideo`
3. Railway detecta o `railway.toml` na raiz e usa o Dockerfile da API

### 3.2 Adicionar serviços gerenciados

No painel do projeto, clique em **+ New**:
- **Database → PostgreSQL** — anote a `DATABASE_URL` gerada
- **Database → Redis** — anote a `REDIS_URL` gerada

### 3.3 Variáveis de ambiente da API

Em **Variables** do serviço API, adicione:

```
NODE_ENV=production
API_PORT=3001
APP_URL=https://aprovavideo.com.br

DATABASE_URL=<copiado do serviço PostgreSQL do Railway>
REDIS_URL=<copiado do serviço Redis do Railway>

JWT_SECRET=<string aleatória longa — ex: openssl rand -hex 32>
JWT_REFRESH_SECRET=<outra string aleatória>

GOOGLE_CLIENT_ID=<seu client ID do Google Cloud>
GOOGLE_CLIENT_SECRET=<seu client secret>
GOOGLE_CALLBACK_URL=https://api.aprovavideo.com.br/api/v1/auth/google/callback

AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=<sua access key>
AWS_SECRET_ACCESS_KEY=<sua secret key>
AWS_S3_BUCKET=aprovavideo-videos
AWS_CLOUDFRONT_DOMAIN=<sua-distribuicao.cloudfront.net>
AWS_MEDIACONVERT_ENDPOINT=<seu endpoint mediaconvert>
AWS_MEDIACONVERT_ROLE_ARN=<arn da role>

WEBHOOK_SECRET=<segredo para validar webhooks MediaConvert>

SENDGRID_API_KEY=<SG.sua-chave>
SENDGRID_FROM_EMAIL=noreply@aprovavideo.com.br
SENDGRID_FROM_NAME=AprovaVídeo

STRIPE_SECRET_KEY=<sk_live_...>
STRIPE_WEBHOOK_SECRET=<whsec_...>
STRIPE_PRO_PRICE_ID=<price_...>
STRIPE_AGENCY_PRICE_ID=<price_...>

CORS_ORIGINS=https://aprovavideo.com.br
```

### 3.4 Domínio da API

Em **Settings → Networking → Custom Domain**, adicione:
`api.aprovavideo.com.br` → aponte o CNAME para o domínio do Railway

---

## 4. Vercel — Frontend Next.js

### 4.1 Importar projeto

1. Acesse [vercel.com](https://vercel.com) → **Add New Project**
2. Importe o repositório `aprovavideo` do GitHub
3. **Framework Preset**: Next.js
4. **Root Directory**: `apps/web`
5. Vercel detecta o `vercel.json` na raiz automaticamente

### 4.2 Variáveis de ambiente do Web

```
NEXT_PUBLIC_APP_URL=https://aprovavideo.com.br
NEXT_PUBLIC_API_URL=https://api.aprovavideo.com.br
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
```

### 4.3 Domínio

Em **Settings → Domains**, adicione `aprovavideo.com.br`.

---

## 5. Stripe — configurar webhook

1. No Dashboard Stripe → **Developers → Webhooks → Add endpoint**
2. URL: `https://api.aprovavideo.com.br/api/v1/subscriptions/webhook`
3. Eventos a escutar:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_failed`
4. Copie o **Signing secret** e adicione como `STRIPE_WEBHOOK_SECRET` no Railway

---

## 6. AWS MediaConvert — configurar webhook

O MediaConvert notifica via SNS. Configure o tópico SNS para enviar para:
`https://api.aprovavideo.com.br/api/v1/webhooks/mediaconvert`

---

## 7. Google OAuth — atualizar origens

No [Google Cloud Console](https://console.cloud.google.com) → Credentials:
- **Authorized JavaScript origins**: `https://aprovavideo.com.br`
- **Authorized redirect URIs**: `https://api.aprovavideo.com.br/api/v1/auth/google/callback`

---

## 8. Verificar deploy

```bash
# Health check da API
curl https://api.aprovavideo.com.br/api/v1/health

# Deve retornar:
# {"status":"ok","timestamp":"2025-06-20T..."}
```

---

## 9. CI/CD automático

O arquivo `.github/workflows/ci.yml` roda a cada push na `main`:
- Type-check de todos os workspaces
- Build da API e do Web

O Railway e a Vercel fazem re-deploy automático a cada push na `main` após o CI passar.

---

## Ambientes

| Ambiente | Branch | URL |
|---|---|---|
| Produção | `main` | `aprovavideo.com.br` |
| Preview | `develop` / PRs | URL gerada pela Vercel |
