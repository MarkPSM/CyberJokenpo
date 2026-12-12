import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { Choice } from '../lib/game'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export type RoomMessage =
  | { type: 'pick-locked'; playerId: string; round: number }
  | { type: 'pick-reveal'; playerId: string; round: number; choice: Choice }
  | { type: 'next-ready'; playerId: string; round: number }

export type PlayerPresence = {
  playerId: string
  name: string
  joinedAt: number
}

export type ConnectionStatus = 'disabled' | 'connecting' | 'connected' | 'error'

type UseRoomOptions = {
  roomCode: string | null
  playerId: string
  playerName: string
  onMessage: (message: RoomMessage) => void
}

export function useRoom({ roomCode, playerId, playerName, onMessage }: UseRoomOptions) {
  const [status, setStatus] = useState<ConnectionStatus>('disabled')
  const [players, setPlayers] = useState<PlayerPresence[]>([])
  const [error, setError] = useState<string | null>(null)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage

  useEffect(() => {
    if (!roomCode) {
      setStatus('disabled')
      setPlayers([])
      setError(null)
      return
    }

    if (!isSupabaseConfigured || !supabase) {
      setStatus('error')
      setError('Supabase ainda não foi configurado. Preencha o arquivo .env.local para habilitar partidas online.')
      return
    }

    // Capture the non-null client before creating callbacks/cleanup closures.
    // TypeScript does not preserve the imported variable's narrowing inside them.
    const client = supabase

    let active = true
    setStatus('connecting')
    setPlayers([])
    setError(null)

    const channel = client.channel(`cyber-jokenpo:${roomCode}`, {
      config: {
        broadcast: { self: false, ack: true },
        presence: { key: playerId },
      },
    })

    channel
      .on('presence', { event: 'sync' }, () => {
        if (!active) return
        const presence = channel.presenceState<PlayerPresence>()
        const uniquePlayers = new Map<string, PlayerPresence>()
        Object.values(presence)
          .flat()
          .forEach((player) => uniquePlayers.set(player.playerId, player))
        setPlayers(Array.from(uniquePlayers.values()).sort((a, b) => a.joinedAt - b.joinedAt))
      })
      .on('broadcast', { event: 'game' }, ({ payload }) => {
        if (!active || !payload || payload.playerId === playerId) return
        onMessageRef.current(payload as RoomMessage)
      })
      .subscribe(async (subscriptionStatus, subscriptionError) => {
        if (!active) return
        if (subscriptionStatus === 'SUBSCRIBED') {
          setStatus('connected')
          try {
            await channel.track({ playerId, name: playerName, joinedAt: Date.now() })
          } catch {
            setStatus('error')
            setError('Não foi possível registrar sua presença na sala. Tente entrar novamente.')
          }
        } else if (subscriptionStatus === 'CHANNEL_ERROR' || subscriptionStatus === 'TIMED_OUT') {
          setStatus('error')
          setError(subscriptionError?.message ?? 'Não foi possível conectar à sala. Confira a configuração do Supabase.')
        } else if (subscriptionStatus === 'CLOSED') {
          setStatus('disabled')
        }
      })

    channelRef.current = channel

    return () => {
      active = false
      channelRef.current = null
      void client.removeChannel(channel)
    }
  }, [roomCode, playerId, playerName])

  const send = useCallback(async (message: RoomMessage): Promise<boolean> => {
    const channel = channelRef.current
    if (!channel) return false
    try {
      const result = await channel.send({ type: 'broadcast', event: 'game', payload: message })
      return result === 'ok'
    } catch {
      return false
    }
  }, [])

  return { status, players, error, send }
}
