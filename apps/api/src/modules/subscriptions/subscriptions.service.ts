import {
  Injectable, Logger, BadRequestException, NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import Stripe from 'stripe'

// Mapeamento plano → price ID do Stripe (configurado no env)
const PRICE_IDS: Record<string, string | undefined> = {
  pro:    process.env.STRIPE_PRO_PRICE_ID,
  agency: process.env.STRIPE_AGENCY_PRICE_ID,
}

// Mapeamento price ID → plano (invertido, construído em runtime)
function buildPriceToplan(): Record<string, string> {
  const map: Record<string, string> = {}
  for (const [plan, priceId] of Object.entries(PRICE_IDS)) {
    if (priceId) map[priceId] = plan
  }
  return map
}

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name)
  private readonly stripe: Stripe

  constructor(private prisma: PrismaService) {
    this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? '', {
      apiVersion: '2025-05-28.basil',
    })
  }

  // ── Criar sessão de checkout ──────────────────────────────

  async createCheckoutSession(userId: string, plan: 'pro' | 'agency') {
    const priceId = PRICE_IDS[plan]
    if (!priceId) {
      throw new BadRequestException(`Price ID para plano "${plan}" não configurado`)
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new NotFoundException()

    // Garante que o customer existe no Stripe
    const customerId = await this.ensureCustomer(user)

    const session = await this.stripe.checkout.sessions.create({
      customer:    customerId,
      mode:        'subscription',
      line_items:  [{ price: priceId, quantity: 1 }],
      success_url: `${process.env.APP_URL}/configuracoes?upgrade=success`,
      cancel_url:  `${process.env.APP_URL}/configuracoes?upgrade=cancelled`,
      metadata:    { userId, plan },
      subscription_data: {
        metadata: { userId, plan },
        trial_period_days: plan === 'pro' ? 14 : undefined,
      },
      allow_promotion_codes: true,
      locale: 'pt-BR',
    })

    return { data: { url: session.url } }
  }

  // ── Criar sessão do portal de gerenciamento ───────────────

  async createPortalSession(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new NotFoundException()
    if (!user.stripeCustomerId) {
      throw new BadRequestException('Nenhuma assinatura ativa encontrada')
    }

    const session = await this.stripe.billingPortal.sessions.create({
      customer:   user.stripeCustomerId,
      return_url: `${process.env.APP_URL}/configuracoes`,
    })

    return { data: { url: session.url } }
  }

  // ── Processar webhook do Stripe ───────────────────────────

  async handleWebhook(payload: Buffer, signature: string) {
    let event: Stripe.Event

    try {
      event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET ?? '',
      )
    } catch (err: any) {
      this.logger.warn(`Webhook signature inválida: ${err.message}`)
      throw new BadRequestException('Webhook signature inválida')
    }

    this.logger.log(`Stripe event: ${event.type}`)

    switch (event.type) {
      case 'checkout.session.completed':
        await this.onCheckoutCompleted(event.data.object as Stripe.Checkout.Session)
        break

      case 'customer.subscription.updated':
        await this.onSubscriptionUpdated(event.data.object as Stripe.Subscription)
        break

      case 'customer.subscription.deleted':
        await this.onSubscriptionDeleted(event.data.object as Stripe.Subscription)
        break

      case 'invoice.payment_failed':
        await this.onPaymentFailed(event.data.object as Stripe.Invoice)
        break

      default:
        this.logger.debug(`Evento não tratado: ${event.type}`)
    }

    return { received: true }
  }

  // ── Handlers de eventos ───────────────────────────────────

  private async onCheckoutCompleted(session: Stripe.Checkout.Session) {
    const userId = session.metadata?.userId
    const plan   = session.metadata?.plan

    if (!userId || !plan) return

    const subscription = session.subscription
      ? await this.stripe.subscriptions.retrieve(session.subscription as string)
      : null

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        plan:            plan as any,
        stripeCustomerId: session.customer as string,
        planExpiresAt:   subscription
          ? new Date((subscription.current_period_end) * 1000)
          : null,
      },
    })

    this.logger.log(`User ${userId} upgraded to ${plan}`)
  }

  private async onSubscriptionUpdated(sub: Stripe.Subscription) {
    const userId = sub.metadata?.userId
    if (!userId) return

    const priceToplan = buildPriceToplan()
    const priceId     = sub.items.data[0]?.price.id
    const plan        = priceId ? priceToplan[priceId] : undefined

    if (!plan) return

    const status = sub.status

    if (status === 'active' || status === 'trialing') {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          plan:          plan as any,
          planExpiresAt: new Date(sub.current_period_end * 1000),
        },
      })
    } else if (status === 'past_due') {
      // Mantém o plano mas sinaliza que está atrasado — poderia enviar email
      this.logger.warn(`Subscription past_due for user ${userId}`)
    }
  }

  private async onSubscriptionDeleted(sub: Stripe.Subscription) {
    const userId = sub.metadata?.userId
    if (!userId) return

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        plan:          'starter' as any,
        planExpiresAt: null,
      },
    })

    this.logger.log(`User ${userId} downgraded to starter (subscription deleted)`)
  }

  private async onPaymentFailed(invoice: Stripe.Invoice) {
    const customerId = typeof invoice.customer === 'string'
      ? invoice.customer
      : invoice.customer?.id

    if (!customerId) return

    const user = await this.prisma.user.findUnique({
      where: { stripeCustomerId: customerId },
    })

    if (!user) return
    this.logger.warn(`Payment failed for user ${user.id} (customer ${customerId})`)
    // NotificationsService pode enviar email de alerta aqui no futuro
  }

  // ── Helpers ───────────────────────────────────────────────

  private async ensureCustomer(user: { id: string; email: string; name: string; stripeCustomerId: string | null }): Promise<string> {
    if (user.stripeCustomerId) return user.stripeCustomerId

    const customer = await this.stripe.customers.create({
      email:    user.email,
      name:     user.name,
      metadata: { userId: user.id },
    })

    await this.prisma.user.update({
      where: { id: user.id },
      data:  { stripeCustomerId: customer.id },
    })

    return customer.id
  }
}
