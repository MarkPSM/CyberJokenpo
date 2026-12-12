export const CHOICES = ['Firewall', 'Phishing', 'Malware'] as const

export type Choice = (typeof CHOICES)[number]
export type Outcome = 'win' | 'loss' | 'draw'

export const CHOICE_META: Record<Choice, { emoji: string; subtitle: string }> = {
  Firewall: { emoji: '🛡️', subtitle: 'Defesa de rede' },
  Phishing: { emoji: '🎣', subtitle: 'Engenharia social' },
  Malware: { emoji: '🦠', subtitle: 'Software malicioso' },
}

const defeats: Record<Choice, Choice> = {
  Firewall: 'Malware',
  Phishing: 'Firewall',
  Malware: 'Phishing',
}

export function getOutcome(myChoice: Choice, opponentChoice: Choice): Outcome {
  if (myChoice === opponentChoice) return 'draw'
  return defeats[myChoice] === opponentChoice ? 'win' : 'loss'
}

export function makeRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const randomValues = new Uint8Array(8)
  crypto.getRandomValues(randomValues)
  return Array.from(randomValues, (value) => alphabet[value % alphabet.length]).join('')
}

export function getOrCreatePlayerId(): string {
  const key = 'cyber-jokenpo-player-id'
  const existing = sessionStorage.getItem(key)
  if (existing) return existing

  const playerId = crypto.randomUUID()
  sessionStorage.setItem(key, playerId)
  return playerId
}
