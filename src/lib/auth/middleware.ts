import type { NextApiRequest, NextApiResponse } from 'next'
import jwt from 'jsonwebtoken'
import { clerkClient } from '@clerk/nextjs/server'
import { prisma } from '../db/client'

export interface AuthResult {
  authenticated: boolean
  user?: {
    id: string
    email: string
    name: string
  }
  error?: string
}

async function getOrCreateDbUser(clerkId: string): Promise<{ id: string; email: string; name: string }> {
  const existing = await prisma.user.findUnique({ where: { clerk_id: clerkId } })
  if (existing) {
    return { id: existing.id, email: existing.email, name: existing.name || '' }
  }

  const clerk = await clerkClient()
  const clerkUser = await clerk.users.getUser(clerkId)
  const primaryEmail = clerkUser.emailAddresses.find(e => e.id === clerkUser.primaryEmailAddressId)
    || clerkUser.emailAddresses[0]

  if (!primaryEmail) {
    return { id: clerkId, email: `${clerkId}@unknown.com`, name: `${clerkUser.firstName || ''} ${clerkUser.lastName || ''}`.trim() || 'User' }
  }

  const email = primaryEmail.emailAddress
  const name = `${clerkUser.firstName || ''} ${clerkUser.lastName || ''}`.trim() || clerkUser.username || email.split('@')[0]

  const byEmail = await prisma.user.findUnique({ where: { email } })
  if (byEmail) {
    await prisma.user.update({ where: { id: byEmail.id }, data: { clerk_id: clerkId, name: name || byEmail.name } })
    return { id: byEmail.id, email: byEmail.email, name: name || byEmail.name || email.split('@')[0] }
  }

  const newUser = await prisma.user.create({
    data: { clerk_id: clerkId, email, name, emailVerified: true },
  })
  return { id: newUser.id, email: newUser.email, name: newUser.name || email.split('@')[0] }
}

// ponytail: JWT decode without verify — clerkMiddleware already validated cookie at Edge layer.
// DB-first lookup avoids Clerk API call on every request. Only new users trigger clerkClient.
function extractClerkId(req: NextApiRequest): string | null {
  const sessionCookie = req.cookies.__session
  if (!sessionCookie) return null

  const decoded = jwt.decode(sessionCookie)
  if (!decoded || typeof decoded !== 'object' || !('sub' in decoded)) return null

  return decoded.sub as string
}

export async function getSessionFromRequest(req: NextApiRequest): Promise<AuthResult> {
  try {
    const clerkId = extractClerkId(req)

    if (!clerkId) {
      return { authenticated: false, error: 'No authentication token provided' }
    }

    const { id, email, name } = await getOrCreateDbUser(clerkId)

    await ensureUserProfile(id, email, name)

    return { authenticated: true, user: { id, email, name } }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Authentication error'
    console.error('[Auth] getSessionFromRequest error:', message)
    return { authenticated: false, error: message }
  }
}

export async function requireAuth(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<(AuthResult & { authenticated: true }) | null> {
  const authResult = await getSessionFromRequest(req)

  if (!authResult.authenticated) {
    res.status(401).json({
      error: 'Authentication required',
      message: authResult.error || 'Please log in to access this resource',
      code: 'UNAUTHORIZED',
    })
    return null
  }

  return authResult as AuthResult & { authenticated: true }
}

export async function ensureUserProfile(userId: string, email: string, name?: string) {
  try {
    const existing = await prisma.userProfile.findUnique({ where: { userId } })
    if (!existing) {
      await prisma.userProfile.create({
        data: {
          userId,
          totalPoints: 0,
          level: 1,
          generationCount: 0,
          achievements: '[]',
          currentStreak: 0,
          longestStreak: 0,
          weeklyPoints: 0,
          weeklyGenerationCount: 0,
          streakBonusMultiplier: 1.0,
        },
      })
    }
  } catch (error) {
    console.error('[Auth] Error ensuring user profile:', error)
  }
}

export function getLinkedInAuthUrl(redirectUri: string, state: string): string {
  const clientId = process.env.LINKEDIN_CLIENT_ID
  if (!clientId) {
    throw new Error('LINKEDIN_CLIENT_ID is not configured')
  }

  const scopes = ['openid', 'profile', 'email', 'w_member_social']
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    state: state,
    scope: scopes.join(' '),
  })

  return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`
}