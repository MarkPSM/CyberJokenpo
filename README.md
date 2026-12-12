# Cyber Jokenpô

Jogo 1 contra 1 de cibersegurança, feito com **React + Vite + TypeScript + Tailwind CSS**. As salas usam Supabase Realtime para presença e troca de mensagens entre os dois navegadores.

## Requisitos

- Node.js **22.12+**
- npm
- Uma conta Supabase (plano gratuito serve para começar)

## 1. Instalar dependências

```bash
npm install
```

## 2. Configurar o Supabase

1. Crie um projeto em [supabase.com](https://supabase.com/).
2. No painel do projeto, abra **Connect** ou **Project Settings → API**.
3. Copie a **Project URL** e a chave **publishable** (`sb_publishable_...`). Não use a chave `secret` ou `service_role` no frontend.
4. Na raiz deste projeto, duplique `.env.example` e renomeie a cópia para `.env.local`.
5. Preencha as duas variáveis:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_SUA_CHAVE_PUBLICA
```

O Supabase Realtime deve estar habilitado no projeto. O app usa canais públicos com nomes de tópico difíceis de adivinhar (código aleatório de 8 caracteres); não é necessário criar tabelas ou executar SQL para esta versão.

> **Importante sobre privacidade e segurança:** esta implementação foi pensada para partidas casuais entre amigos. O código da sala funciona como convite, mas canais públicos não são controle de acesso forte. As mensagens são enviadas pelos navegadores, portanto um participante tecnicamente avançado pode falsificar eventos. Não use esta versão para torneios, apostas, dados sensíveis ou partidas com premiação. Para isso, mova a validação das jogadas para funções no servidor e use canais privados com políticas de autorização.

## 3. Rodar localmente

```bash
npm run dev
```

Abra o endereço exibido no terminal, normalmente `http://localhost:5173`.

## 4. Fazer o build

```bash
npm run typecheck
npm run build
npm run preview
```

Os arquivos finais ficam em `dist/`.

## 5. Publicar na Vercel

1. Envie a pasta do projeto para um repositório GitHub.
2. Na Vercel, escolha **Add New → Project** e importe o repositório.
3. A Vercel detecta o Vite automaticamente. O comando de build é `npm run build` e a pasta de saída é `dist`.
4. Em **Project Settings → Environment Variables**, adicione:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. Faça o deploy (ou redeploy depois de adicionar as variáveis).

Qualquer alteração em variáveis de ambiente exige um novo deploy para chegar à versão publicada.

## Como jogar

1. Cada jogador abre o mesmo site e informa um nome ou apelido.
2. Um jogador cria uma sala e compartilha o link ou código de 8 caracteres.
3. O outro jogador abre o link ou digita o código.
4. Quando os dois estiverem conectados, cada um escolhe seu elemento e confirma.
5. As escolhas só são reveladas depois que ambos confirmam.
6. Para começar a próxima rodada, os dois jogadores precisam clicar em **Próxima rodada**.

### Vantagens

- Firewall vence Malware.
- Phishing vence Firewall.
- Malware vence Phishing.

## Estrutura de pastas

```text
cyber-jokenpo/
├── .env.example
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── README.md
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── vite-env.d.ts
    ├── hooks/
    │   └── useRoom.ts
    └── lib/
        ├── game.ts
        └── supabase.ts
```

## Observações

- O placar e o histórico são mantidos no estado da página e são reiniciados se ela for recarregada.
- Não há cadastro de usuário. O identificador do jogador é criado localmente por aba/sessão.
- A sala comporta dois jogadores. Se um terceiro entrar, o jogo é bloqueado naquela sala.
