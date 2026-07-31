import { User } from '../types/auth'
import { rewardsService } from './rewardsService'

export class AuthService {
  private static instance: AuthService
  private currentUser: User | null = null

  static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService()
    }
    return AuthService.instance
  }

  getCurrentUser(): User | null {
    return this.currentUser
  }

  setCurrentUser(user: User | null) {
    this.currentUser = user
  }

  async updateUserPoints(userId: string, points: number): Promise<{ user: User | null, newAchievements: any[] }> {
    try {
      const response = await fetch('/api/user/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_points', points }),
        credentials: 'include',
      })

      if (!response.ok) {
        return { user: null, newAchievements: [] }
      }

      const data = await response.json()
      if (!data.success || !data.stats) {
        return { user: null, newAchievements: [] }
      }

      const userForAchievements = {
        id: userId,
        email: this.currentUser?.email || '',
        name: this.currentUser?.name || '',
        totalPoints: data.stats.totalPoints,
        level: data.stats.level,
        achievements: data.stats.achievements,
        generationCount: data.stats.generationCount,
      }

      const newAchievements = rewardsService.checkNewAchievements(userForAchievements)

      for (const achievement of newAchievements) {
        if (!data.stats.achievements.includes(achievement.id)) {
          await fetch('/api/user/stats', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'add_achievement', achievement: achievement.id }),
            credentials: 'include',
          })
          await fetch('/api/user/stats', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'add_points', points: achievement.points }),
            credentials: 'include',
          })
        }
      }

      if (this.currentUser?.id === userId) {
        const freshResponse = await fetch('/api/user/stats', { method: 'GET', credentials: 'include' })
        if (freshResponse.ok) {
          const freshData = await freshResponse.json()
          if (freshData.success && freshData.stats) {
            const updatedUser = {
              ...this.currentUser,
              totalPoints: freshData.stats.totalPoints,
              level: freshData.stats.level,
              achievements: freshData.stats.achievements,
              generationCount: freshData.stats.generationCount,
            }
            this.currentUser = updatedUser
            return { user: updatedUser, newAchievements }
          }
        }
      }

      return { user: null, newAchievements }
    } catch (error) {
      console.error('Error updating user points:', error)
      return { user: null, newAchievements: [] }
    }
  }

  async incrementGenerationCount(userId: string): Promise<void> {
    try {
      const response = await fetch('/api/user/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'increment_generation' }),
        credentials: 'include',
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success && data.stats && this.currentUser?.id === userId) {
          this.currentUser = {
            ...this.currentUser,
            generationCount: data.stats.generationCount,
          }
        }
      }
    } catch (error) {
      console.error('Error incrementing generation count:', error)
    }
  }

  async loadUserStats(): Promise<void> {
    try {
      await fetch('/api/user/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_login' }),
        credentials: 'include',
      })

      const response = await fetch('/api/user/stats', { method: 'GET', credentials: 'include' })

      if (response.ok) {
        const data = await response.json()
        if (data.success && data.stats && this.currentUser) {
          this.currentUser = {
            ...this.currentUser,
            totalPoints: data.stats.totalPoints,
            level: data.stats.level,
            achievements: data.stats.achievements,
            generationCount: data.stats.generationCount,
          }
        }
      }
    } catch (error) {
      console.error('Error loading user stats:', error)
    }
  }
}

export const authService = AuthService.getInstance()