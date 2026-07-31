import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react'
import { useAuth as useClerkAuth, useUser } from '@clerk/nextjs'
import { User, AuthState } from '../types/auth'
import { authService } from '../services/authService'
import { useToast } from '@chakra-ui/react'

interface AuthContextType extends AuthState {
  addPoints: (points: number) => Promise<void>
  incrementGeneration: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: ReactNode
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const { isLoaded, isSignedIn } = useClerkAuth()
  const { user: clerkUser } = useUser()
  const toast = useToast()
  const [appUser, setAppUser] = useState<User | null>(null)

  useEffect(() => {
    if (!isLoaded) return

    if (!isSignedIn || !clerkUser) {
      setAppUser(null)
      authService.setCurrentUser(null)
      return
    }

    const primaryEmail = clerkUser.primaryEmailAddress?.emailAddress || clerkUser.emailAddresses?.[0]?.emailAddress || ''
    const user: User = {
      id: clerkUser.id,
      email: primaryEmail,
      name: `${clerkUser.firstName || ''} ${clerkUser.lastName || ''}`.trim() || clerkUser.username || primaryEmail.split('@')[0],
    }

    setAppUser(user)
    authService.setCurrentUser(user)
    authService.loadUserStats()
  }, [isLoaded, isSignedIn, clerkUser])

  const addPoints = useCallback(async (points: number) => {
    if (!appUser) return

    const result = await authService.updateUserPoints(appUser.id, points)
    if (result.user) {
      setAppUser(result.user)

      for (const achievement of result.newAchievements) {
        toast({
          title: `Achievement Unlocked!`,
          description: `${achievement.name}: ${achievement.description} (+${achievement.points} bonus points)`,
          status: 'success',
          duration: 5000,
          isClosable: true,
          position: 'top-right',
        })
      }
    }
  }, [appUser, toast])

  const incrementGeneration = useCallback(async () => {
    if (!appUser) return

    await authService.incrementGenerationCount(appUser.id)
    setAppUser(prev => prev ? { ...prev, generationCount: (prev.generationCount || 0) + 1 } : null)
  }, [appUser])

  const value: AuthContextType = {
    user: appUser,
    isLoading: !isLoaded,
    isAuthenticated: isLoaded && isSignedIn,
    addPoints,
    incrementGeneration,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}