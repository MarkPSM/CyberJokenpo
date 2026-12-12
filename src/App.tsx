import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  Cpu,
  LockKeyhole,
  Radio,
  Shield,
  Swords,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react'
import { CHOICES, CHOICE_META, getOutcome, getOrCreatePlayerId, makeRoomCode } from './lib/game'
import type { Choice, Outcome } from './lib/game'
import { isSupabaseConfigured } from './lib/supabase'
import { useRoom } from './hooks/useRoom'
import type { RoomMessage } from './hooks/useRoom'

type Scores = { wins: number; losses: number; draws: number }
type HistoryItem = { round: number; mine: Choice; theirs: Choice; outcome: Outcome }

const outcomeLabels: Record<Outcome, string> = {
  win: 'VOCÊ VENCEU A RODADA',
  loss: 'SEU ADVERSÁRIO VENCEU',
  draw: 'EMPATE',
}

function readSavedName(): string {
  try {
    return localStorage.getItem('cyber-jokenpo-name') ?? ''
  } catch {
    return ''
  }
}

function App() {
  const [playerId] = useState(getOrCreatePlayerId)
  const [playerName, setPlayerName] = useState(readSavedName)
  const [roomCode, setRoomCode] = useState<string | null>(() => {
    return new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? null
  })
  const [joinCode, setJoinCode] = useState(() => {
    return new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? ''
  })
  const [selected, setSelected] = useState<Choice | null>(null)
  const [locked, setLocked] = useState(false)
  const [opponentLocked, setOpponentLocked] = useState(false)
  const [myReveal, setMyReveal] = useState<Choice | null>(null)
  const [opponentReveal, setOpponentReveal] = useState<Choice | null>(null)
  const [result, setResult] = useState<Outcome | null>(null)
  const [round, setRound] = useState(1)
  const [scores, setScores] = useState<Scores>({ wins: 0, losses: 0, draws: 0 })
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [localReadyNext, setLocalReadyNext] = useState(false)
  const [peerReadyNext, setPeerReadyNext] = useState(false)
  const [notice, setNotice] = useState('')
  const [copied, setCopied] = useState(false)

  const handleRoomMessage = useCallback((message: RoomMessage) => {
    if (message.playerId === playerId || message.round !== round) return

    if (message.type === 'pick-locked') {
      setOpponentLocked(true)
    } else if (message.type === 'pick-reveal') {
      setOpponentLocked(true)
      setOpponentReveal(message.choice)
    } else if (message.type === 'next-ready') {
      setPeerReadyNext(true)
    }
  }, [playerId, round])

  const { status, players, error, send } = useRoom({
    roomCode,
    playerId,
    playerName: playerName.trim() || 'Jogador',
    onMessage: handleRoomMessage,
  })

  const opponent = useMemo(
    () => players.find((player) => player.playerId !== playerId) ?? null,
    [players, playerId],
  )
  const roomFull = players.length > 2
  const canPlay = status === 'connected' && players.length === 2 && !roomFull

  useEffect(() => {
    if (!locked || !opponentLocked || !selected || myReveal) return
    setMyReveal(selected)
    void send({ type: 'pick-reveal', playerId, round, choice: selected }).then((ok) => {
      if (!ok) setNotice('A revelação não foi enviada. Verifique a conexão e tente novamente.')
    })
  }, [locked, opponentLocked, selected, myReveal, playerId, round, send])

  useEffect(() => {
    if (!myReveal || !opponentReveal || result) return
    const outcome = getOutcome(myReveal, opponentReveal)
    setResult(outcome)
    setScores((current) => ({
      wins: current.wins + (outcome === 'win' ? 1 : 0),
      losses: current.losses + (outcome === 'loss' ? 1 : 0),
      draws: current.draws + (outcome === 'draw' ? 1 : 0),
    }))
    setHistory((current) => [
      { round, mine: myReveal, theirs: opponentReveal, outcome },
      ...current,
    ])
  }, [myReveal, opponentReveal, result, round])

  useEffect(() => {
    if (!result || !localReadyNext || !peerReadyNext) return
    setRound((current) => current + 1)
    setSelected(null)
    setLocked(false)
    setOpponentLocked(false)
    setMyReveal(null)
    setOpponentReveal(null)
    setResult(null)
    setLocalReadyNext(false)
    setPeerReadyNext(false)
    setNotice('')
  }, [result, localReadyNext, peerReadyNext])

  useEffect(() => {
    if (roomCode) {
      window.history.replaceState({}, '', `${window.location.pathname}?room=${roomCode}`)
    } else if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [roomCode])

  function saveName(value: string) {
    setPlayerName(value)
    try {
      localStorage.setItem('cyber-jokenpo-name', value)
    } catch {
      // O nome continua disponível durante esta sessão, mesmo sem localStorage.
    }
  }

  function enterRoom(code: string) {
    if (!isSupabaseConfigured) {
      setNotice('Antes de criar ou entrar em uma sala, configure as variáveis do Supabase no arquivo .env.local. Veja o README.')
      return
    }
    setNotice('')
    resetRoundState()
    setRoomCode(code)
  }

  function resetRoundState() {
    setSelected(null)
    setLocked(false)
    setOpponentLocked(false)
    setMyReveal(null)
    setOpponentReveal(null)
    setResult(null)
    setRound(1)
    setScores({ wins: 0, losses: 0, draws: 0 })
    setHistory([])
    setLocalReadyNext(false)
    setPeerReadyNext(false)
  }

  function createRoom() {
    if (!playerName.trim()) {
      setNotice('Digite seu nome ou apelido antes de criar uma sala.')
      return
    }
    enterRoom(makeRoomCode())
  }

  function joinRoom() {
    const normalized = joinCode.trim().toUpperCase()
    if (!playerName.trim()) {
      setNotice('Digite seu nome ou apelido antes de entrar em uma sala.')
      return
    }
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(normalized)) {
      setNotice('O código da sala deve ter 8 caracteres. Confira o convite.')
      return
    }
    enterRoom(normalized)
  }

  async function copyInvite() {
    if (!roomCode) return
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setNotice(`Copie este link para convidar seu amigo: ${inviteUrl}`)
    }
  }

  async function lockChoice() {
    if (!selected || !canPlay || locked || result) return
    const sent = await send({ type: 'pick-locked', playerId, round })
    if (!sent) {
      setNotice('Não foi possível confirmar sua escolha. Confira a conexão e tente novamente.')
      return
    }
    setNotice('Escolha bloqueada. Aguardando seu adversário...')
    setLocked(true)
  }

  async function readyForNextRound() {
    if (localReadyNext || !result) return
    const sent = await send({ type: 'next-ready', playerId, round })
    if (!sent) {
      setNotice('Não foi possível enviar a confirmação. Tente novamente.')
      return
    }
    setLocalReadyNext(true)
  }

  function leaveRoom() {
    setRoomCode(null)
    setJoinCode('')
    resetRoundState()
    setNotice('')
  }

  const connectionLabel = status === 'connected'
    ? 'CONECTADO'
    : status === 'connecting'
      ? 'CONECTANDO'
      : status === 'error'
        ? 'SEM CONEXÃO'
        : 'OFFLINE'

  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="hero-panel relative overflow-hidden rounded-3xl px-5 py-8 text-center sm:px-10 sm:py-10">
          <div className="hero-grid" aria-hidden="true" />
          <div className="relative z-10">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/30 bg-cyan-300/10 text-cyan-200 shadow-[0_0_35px_rgba(34,211,238,.18)]">
              <Shield size={26} />
            </div>
            <p className="text-[10px] font-bold tracking-[0.35em] text-cyan-200/80 sm:text-xs">SECURITY PROTOCOL // 001</p>
            <h1 className="neon-title mt-2 text-4xl font-black tracking-[-0.06em] sm:text-6xl">CYBER JOKENPÔ</h1>
            <p className="mt-3 text-xs font-medium tracking-[0.23em] text-slate-300/70 sm:text-sm">THINK <span className="text-cyan-300">•</span> ATTACK <span className="text-cyan-300">•</span> DEFEND</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <span className="hero-chip"><LockKeyhole size={12} /> SALAS COM CÓDIGO</span>
              <span className="hero-chip"><Radio size={12} /> TEMPO REAL</span>
              <span className="hero-chip"><Swords size={12} /> 1 VS 1</span>
            </div>
          </div>
        </header>

        {!roomCode ? (
          <section className="grid gap-5 md:grid-cols-[1.1fr_.9fr]">
            <div className="cyber-card p-5 sm:p-7">
              <div className="flex items-center gap-3">
                <div className="icon-box"><Zap size={20} /></div>
                <div>
                  <p className="eyebrow">CENTRAL DE OPERAÇÕES</p>
                  <h2 className="text-xl font-bold text-white">Entrar na arena</h2>
                </div>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-400">Crie uma sala para convidar um amigo ou use o código que ele compartilhou com você.</p>

              <label className="field-label mt-6" htmlFor="player-name">SEU NOME OU APELIDO</label>
              <input
                id="player-name"
                value={playerName}
                onChange={(event) => saveName(event.target.value.slice(0, 18))}
                placeholder="Ex.: Neo"
                maxLength={18}
                className="cyber-input mt-2"
              />

              <button type="button" onClick={createRoom} disabled={!isSupabaseConfigured} className="primary-button mt-5">
                <span>＋</span> CRIAR NOVA SALA
              </button>

              <div className="my-5 flex items-center gap-3 text-[10px] font-bold tracking-[0.25em] text-slate-600">
                <span className="h-px flex-1 bg-slate-700/70" /> OU ENTRE COM UM CÓDIGO <span className="h-px flex-1 bg-slate-700/70" />
              </div>

              <label className="field-label" htmlFor="room-code">CÓDIGO DA SALA</label>
              <input
                id="room-code"
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 8))}
                onKeyDown={(event) => { if (event.key === 'Enter') joinRoom() }}
                placeholder="ABCD2345"
                maxLength={8}
                className="cyber-input mt-2 text-center font-mono tracking-[0.3em]"
              />
              <button type="button" onClick={joinRoom} disabled={!isSupabaseConfigured} className="secondary-button mt-3">
                ENTRAR NA SALA <ChevronRight size={16} />
              </button>
              {!isSupabaseConfigured && (
                <div className="setup-notice mt-5">
                  <WifiOff size={18} className="mt-0.5 shrink-0 text-amber-300" />
                  <div>
                    <p className="font-semibold text-amber-100">Conexão ainda não configurada</p>
                    <p className="mt-1 text-xs leading-5 text-amber-100/65">Adicione a URL e a chave publishable do Supabase ao arquivo <code>.env.local</code>. O passo a passo está no README.</p>
                  </div>
                </div>
              )}
              {notice && <p role="status" className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-xs leading-5 text-amber-100">{notice}</p>}
            </div>

            <div className="flex flex-col gap-5">
              <div className="cyber-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="eyebrow">ARSENAL DISPONÍVEL</p>
                    <h2 className="mt-1 text-lg font-bold text-white">Escolha seu vetor</h2>
                  </div>
                  <Cpu className="text-cyan-300" size={22} />
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {CHOICES.map((choice) => (
                    <div key={choice} className="choice-preview">
                      <span className="text-3xl">{CHOICE_META[choice].emoji}</span>
                      <span className="mt-2 text-xs font-bold text-slate-100">{choice}</span>
                      <span className="mt-1 text-[10px] text-slate-500">{CHOICE_META[choice].subtitle}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="cyber-card p-5 sm:p-6">
                <p className="eyebrow">REGRAS DO CONFRONTO</p>
                <div className="mt-4 space-y-3">
                  <RuleLine icon="🛡️" title="Firewall" text="Malware" />
                  <RuleLine icon="🎣" title="Phishing" text="Firewall" />
                  <RuleLine icon="🦠" title="Malware" text="Phishing" />
                </div>
                <p className="mt-4 border-t border-white/5 pt-3 text-xs leading-5 text-slate-500">As escolhas ficam ocultas até os dois jogadores confirmarem a jogada.</p>
              </div>
            </div>
          </section>
        ) : (
          <section className="grid gap-5 lg:grid-cols-[.86fr_1.14fr]">
            <div className="flex flex-col gap-5">
              <div className="cyber-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="eyebrow">SALA DE CONFRONTO</p>
                  <span className={`status-pill ${status === 'connected' ? 'status-online' : status === 'error' ? 'status-error' : ''}`}>
                    {status === 'connected' ? <Wifi size={12} /> : <WifiOff size={12} />}{connectionLabel}
                  </span>
                </div>
                <div className="mt-5 text-center">
                  <p className="text-[10px] font-bold tracking-[0.3em] text-slate-500">CÓDIGO DE CONVITE</p>
                  <p className="neon-code mt-2 font-mono text-3xl font-black tracking-[0.2em] sm:text-4xl">{roomCode}</p>
                  <button type="button" onClick={copyInvite} className="copy-button mt-4">
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'LINK COPIADO' : 'COPIAR LINK DE CONVITE'}
                  </button>
                </div>
              </div>

              <div className="cyber-card p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">JOGADORES CONECTADOS</p>
                  <span className="text-xs text-slate-500">{Math.min(players.length, 2)}/2</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <PlayerTile name={playerName.trim() || 'Você'} label="VOCÊ" online={status === 'connected'} active />
                  <PlayerTile name={opponent?.name ?? 'Aguardando...'} label="ADVERSÁRIO" online={Boolean(opponent)} active={Boolean(opponent)} />
                </div>
                {roomFull && <p className="mt-3 text-xs text-rose-300">Esta sala já possui dois jogadores. Não é possível iniciar uma terceira conexão.</p>}
                {!opponent && status === 'connected' && <p className="mt-4 text-center text-xs leading-5 text-slate-400">Envie o link ao seu amigo. A partida será liberada quando ele entrar.</p>}
                {error && <p role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-xs leading-5 text-rose-200">{error}</p>}
              </div>
              <button type="button" onClick={leaveRoom} className="secondary-button"><ArrowLeft size={16} /> SAIR DA SALA</button>
            </div>

            <div className="cyber-card min-h-[430px] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">CYBER ARENA</p>
                  <h2 className="mt-1 text-xl font-bold text-white">Duelo de protocolos</h2>
                </div>
                <span className="rounded-lg border border-cyan-300/15 bg-cyan-300/5 px-3 py-2 text-[10px] font-bold tracking-widest text-cyan-200">ROUND {round.toString().padStart(2, '0')}</span>
              </div>

              <div className="scoreboard mt-5 grid grid-cols-3 gap-2 p-3">
                <Score value={scores.wins} label="VITÓRIAS" />
                <Score value={scores.draws} label="EMPATES" />
                <Score value={scores.losses} label="DERROTAS" />
              </div>

              {!canPlay ? (
                <div className="waiting-state mt-5">
                  <div className="waiting-orbit"><Radio size={27} /></div>
                  <p className="mt-5 font-bold text-white">{status === 'connected' ? 'Aguardando adversário' : status === 'error' ? 'Conexão indisponível' : 'Estabelecendo conexão'}</p>
                  <p className="mt-2 max-w-xs text-center text-xs leading-5 text-slate-400">Assim que seu amigo entrar na sala, os protocolos de combate serão habilitados.</p>
                  <div className="mt-5 flex items-center gap-2 text-[10px] font-bold tracking-widest text-cyan-200/70"><span className="pulse-dot" /> AGUARDANDO CONEXÃO</div>
                </div>
              ) : (
                <>
                  <div className="mt-6 text-center">
                    <p className="text-xs font-semibold tracking-widest text-slate-300">{result ? 'RODADA FINALIZADA' : locked ? 'ESCOLHA BLOQUEADA' : 'SELECIONE SEU ELEMENTO'}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{result ? 'Confira o resultado abaixo.' : locked ? 'Sua escolha está protegida. Aguardando o outro jogador.' : 'Os dois jogadores revelam ao mesmo tempo.'}</p>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {CHOICES.map((choice) => {
                      const isSelected = selected === choice
                      return (
                        <button
                          type="button"
                          key={choice}
                          onClick={() => setSelected(choice)}
                          disabled={locked || Boolean(result)}
                          aria-pressed={isSelected}
                          className={`game-choice ${isSelected ? 'game-choice-selected' : ''}`}
                        >
                          <span className="text-3xl sm:text-4xl">{CHOICE_META[choice].emoji}</span>
                          <span className="mt-2 text-xs font-bold">{choice}</span>
                          <span className="mt-1 text-[10px] text-slate-500">{CHOICE_META[choice].subtitle}</span>
                        </button>
                      )
                    })}
                  </div>

                  {!result && !locked && (
                    <button type="button" onClick={lockChoice} disabled={!selected} className="primary-button mt-4">
                      <LockKeyhole size={16} /> CONFIRMAR ESCOLHA
                    </button>
                  )}

                  {locked && !result && (
                    <div className="mt-4 rounded-xl border border-cyan-300/15 bg-cyan-300/5 p-3 text-center text-xs text-cyan-100">
                      <span className="inline-flex items-center gap-2"><LockKeyhole size={14} /> Escolha registrada. {opponentLocked ? 'Revelando jogadas...' : 'Aguardando o adversário...'}</span>
                    </div>
                  )}

                  {result && myReveal && opponentReveal && (
                    <div className="result-panel mt-5 p-4">
                      <p className={`text-center text-xs font-black tracking-[0.18em] ${result === 'win' ? 'text-emerald-300' : result === 'loss' ? 'text-rose-300' : 'text-amber-200'}`}>{outcomeLabels[result]}</p>
                      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
                        <div><span className="text-4xl">{CHOICE_META[myReveal].emoji}</span><p className="mt-2 text-xs font-bold text-white">{myReveal}</p><p className="mt-1 text-[10px] text-slate-500">VOCÊ</p></div>
                        <span className="text-xs font-black tracking-widest text-slate-600">VS</span>
                        <div><span className="text-4xl">{CHOICE_META[opponentReveal].emoji}</span><p className="mt-2 text-xs font-bold text-white">{opponentReveal}</p><p className="mt-1 text-[10px] text-slate-500">{opponent?.name ?? 'ADVERSÁRIO'}</p></div>
                      </div>
                      <button type="button" onClick={readyForNextRound} disabled={localReadyNext} className="secondary-button mt-4">
                        {localReadyNext ? <><Check size={16} /> AGUARDANDO O ADVERSÁRIO</> : <>PRÓXIMA RODADA <ChevronRight size={16} /></>}
                      </button>
                      {localReadyNext && <p className="mt-2 text-center text-[10px] text-slate-500">A próxima rodada começa quando os dois estiverem prontos.</p>}
                    </div>
                  )}
                </>
              )}

              {notice && <p role="status" className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-xs leading-5 text-amber-100">{notice}</p>}

              <div className="mt-6 border-t border-white/5 pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="eyebrow">HISTÓRICO DE RODADAS</p>
                  <span className="text-[10px] text-slate-600">{history.length} REGISTROS</span>
                </div>
                {history.length === 0 ? (
                  <p className="text-xs text-slate-600">Nenhuma rodada disputada nesta sessão.</p>
                ) : (
                  <div className="space-y-2">
                    {history.slice(0, 5).map((item) => (
                      <div key={item.round} className="history-row">
                        <span className="text-slate-500">#{item.round.toString().padStart(2, '0')}</span>
                        <span>{CHOICE_META[item.mine].emoji} {item.mine}</span>
                        <span className="text-slate-600">vs</span>
                        <span>{CHOICE_META[item.theirs].emoji} {item.theirs}</span>
                        <span className={`ml-auto text-[9px] font-black tracking-wider ${item.outcome === 'win' ? 'text-emerald-300' : item.outcome === 'loss' ? 'text-rose-300' : 'text-amber-200'}`}>{item.outcome === 'win' ? 'VITÓRIA' : item.outcome === 'loss' ? 'DERROTA' : 'EMPATE'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        <footer className="flex flex-col items-center justify-center gap-2 pb-2 text-center text-[10px] tracking-[0.14em] text-slate-600 sm:flex-row sm:gap-4">
          <span>CYBER JOKENPÔ</span><span className="hidden sm:inline">•</span><span>UM DUELO DE CIBERSEGURANÇA</span><span className="hidden sm:inline">•</span><span>FEITO PARA JOGAR COM AMIGOS</span>
        </footer>
      </div>
    </main>
  )
}

function RuleLine({ icon, title, text }: { icon: string; title: string; text: string }) {
  return <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.04] text-xl">{icon}</span><span className="text-sm font-semibold text-slate-200">{title}</span><span className="ml-auto text-xs text-slate-500">vence {text}</span></div>
}

function PlayerTile({ name, label, online, active }: { name: string; label: string; online: boolean; active: boolean }) {
  return <div className={`player-tile ${active ? 'player-tile-active' : ''}`}><div className="mb-2 flex justify-center"><div className="player-avatar">{active ? '⌘' : '◌'}</div></div><p className="truncate text-center text-sm font-bold text-slate-100">{name}</p><p className="mt-1 text-center text-[9px] font-bold tracking-[0.2em] text-slate-500">{label}</p><div className={`mt-3 flex items-center justify-center gap-1.5 text-[9px] font-bold tracking-widest ${online ? 'text-emerald-300' : 'text-slate-600'}`}><span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-emerald-300' : 'bg-slate-600'}`} />{online ? 'ONLINE' : 'OFFLINE'}</div></div>
}

function Score({ value, label }: { value: number; label: string }) {
  return <div className="text-center"><p className="font-mono text-2xl font-black text-white">{value}</p><p className="mt-1 text-[9px] font-bold tracking-[0.16em] text-slate-500">{label}</p></div>
}

export default App
