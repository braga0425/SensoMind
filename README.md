# SensoMind - Facial Emotion Recognition for Food

Web application that uses **Artificial Intelligence and Computer Vision** to analyze, in
real time, the image from the user's webcam, identifying facial expressions (happy,
neutral/sad), eating/drinking events and the correlation between emotion and eating
("smiling while eating pizza").

> **Privacy first:** all inference happens **locally in the browser**.
> No image is sent to servers or stored automatically. The emotions displayed are
> **estimates of facial expression**, the system never claims to know a person's actual
> emotional state.

## Features

- 🎥 **Live webcam** with FPS, resolution, camera switching and a friendly screen when access is denied;
- 🙂 **Facial expressions** (happy/neutral-sad) with confidence and probability bars,
  landmarks drawn over the video, head pose (yaw/pitch/roll) and gaze direction;
- 🍕 **Food and drink detection** (COCO classes: pizza, sandwich, banana, cup, bottle…);
- 🤚 **Behavior events** via rules: hand near mouth (sustained) + relevant object
  -> _eating_/_drinking_;
- 🔗 **Emotion × eating correlation**: "Estimated expression: smiling while eating pizza.";
- 📊 **Dashboard** with statistics (time per emotion, predominant), time-series chart,
  distribution and event timeline;
- 💾 **Local persistence** in IndexedDB (samples, events and the session video, recorded
  continuously in WebM), history survives page reloads;
- 📄 **CSV, JSON and video export**: (WebM; or a `.zip` with one file per recording, if the
  session was ended and restarted more than once), only when requested;
- 🔒 **Statistics hidden by default**: the analysis panel (charts, timeline,
  emotion/behavior/objects) only appears after a password; by default only the video is shown;
- ▶️⏹️ **End/Start session**: ending releases the camera and pauses analysis; starting always
  begins from scratch (erases previous samples, events and video) and requests camera permission;
- 🌗 **Options panel**: Light/dark theme, fullscreen, screenshot (video + detections);
- 🖥️ **Optional Windows desktop package** (`npm run package:win`), a native desktop app
  (Electron) packaged as a single portable `.exe`, own window and icon, nothing to install.

## Technologies

| Layer        | Technology                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend     | React 19 · TypeScript (strict) · Vite · Tailwind CSS v4 · shadcn/ui;                                                                |
| AI / Vision  | MediaPipe Tasks Vision — Face Landmarker (478 points + 52 blendshapes), Hand Landmarker, Object Detector (EfficientDet-Lite2/COCO); |
| Emotions     | Classifier over blendshapes + EMA smoothing + hysteresis (pluggable backend);                                                       |
| Charts       | Recharts;                                                                                                                           |
| Persistence  | IndexedDB (`idb`);                                                                                                                  |
| Quality      | ESLint · Prettier.                                                                                                                  |

The models (`.task`/`.tflite`) live in `public/models` and the MediaPipe WASM runtime is
bundled into the build (imported from the npm package itself), the application makes no
external request at runtime.

## How to run it?

Prerequisite: Node.js 20+ (LTS);

```bash
npm install          # installs dependencies
npm run dev          # development server (http://localhost:5173) (you may need 'npm.cmd run dev' on Windows)
npm run build        # production build (dist/)
npm run lint         # ESLint
```

Automated smoke test (headless Edge with a simulated webcam, validates model loading and
absence of runtime errors):

```bash
node scripts/smoke-test.mjs captura.png http://localhost:5173/
```

The AI models are already in `public/models/`. If you need to download them again:

```
https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task
https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task
https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/float16/latest/efficientdet_lite2.tflite
```

Recommended browsers: recent **Chrome/Edge** (GPU delegate in the worker). In browsers without
support, the system automatically falls back to CPU/WASM (performance may decrease).

### Windows desktop package

Generates a single portable `.exe` — a real desktop app (Electron), with its own window, icon
and startup splash screen, not a page opened in the installed browser. Nothing to install, the
recipient just double-clicks it:

```bash
npm run package:win
```

This builds the production bundle, generates the app icon from `public/favicon.svg`, and packages
everything (including an embedded Chromium/Node.js runtime) into a single self-extracting `.exe`
(via `electron-builder`, NSIS "portable" target — build tools are downloaded and cached
automatically on first run). The result is written to `releases/`, without ever overwriting a
previous file there. Details in
[scripts/package-windows.mjs](scripts/package-windows.mjs),
[scripts/build-icon.mjs](scripts/build-icon.mjs) and
[electron/main.cjs](electron/main.cjs).

For local testing without a full build, `npm run electron:start` launches the app straight from
`dist/` in an Electron window.

## Architecture

```
Webcam (getUserMedia)
   │  ImageBitmap per frame (transferable, with backpressure)
   ▼
vision.worker.ts (Web Worker — outside the UI thread)
   ├─ FaceLandmarker     landmarks, blendshapes, head pose, gaze
   ├─ HandLandmarker     fingertips
   └─ ObjectDetector     food/drink (throttled ~3 Hz)
   ▼
AnalysisPipeline (main thread)
   ├─ EmotionClassifier  (blendshapes → happy/neutral-sad, EMA + hysteresis)
   ├─ BehaviorEngine     (FSM: sustained hand↔mouth + object ⇒ eating/drinking)
   ├─ CorrelationEngine  (emotion × event ⇒ context phrases + timeline)
   └─ StorageService     (IndexedDB: samples at 2 Hz + events + continuous WebM video)
   ▼
eventBus (pub/sub) ──► React UI (throttled panels, overlay via rAF)
```

**Performance decision:** per-frame data never passes through React state. The Context API
manages only application state (theme, session, settings); the overlay reads the latest
result via `ref` in `requestAnimationFrame`;

**Pluggable models:** paths/options live in `src/models/modelConfig.ts` and the emotion
backend implements the `EmotionBackend` interface, swapping a model requires no changes to
the architecture.

## Privacy

- All analysis happens **locally** in the browser (WebAssembly/WebGPU);
- The **session video is recorded continuously** (WebM), along with the numeric estimates
  (emotion and event probabilities), everything is saved only in the browser's own IndexedDB,
  nothing is sent to servers;
- Data **only leaves the browser** when the user clicks Export (CSV/JSON/video);
- **Ending the session** releases the camera and pauses recording; **starting a new session**
  permanently erases the previous session's data (samples, events and video) before starting;
- Statistics and analysis panels are **hidden by default** and only appear after a password;
- The privacy notice is shown on first access and can be reopened in the header.

## Credits

Academic Research Project ([FAPERGS](https://fapergs.rs.gov.br/inicial)). Models: [MediaPipe](https://developers.google.com/mediapipe)
(Apache 2.0), object classes from the [COCO](https://cocodataset.org/) dataset.

# [PT-BR] SensoMind - Facial Emotion Recognition for Food

Aplicação web que utiliza **Inteligência Artificial e Visão Computacional** para analisar, em
tempo real, a imagem da webcam do usuário, identificando expressões faciais (feliz,
neutro/triste), eventos de comer/beber e a correlação entre emoção e alimentação
("sorrindo enquanto come pizza").

> **Privacidade em primeiro lugar:** toda a inferência ocorre **localmente no navegador**.
> Nenhuma imagem é enviada a servidores ou armazenada automaticamente. As emoções exibidas são
> **estimativas de expressão facial**, o sistema nunca afirma conhecer o estado emocional real
> de uma pessoa.

## Funcionalidades

- 🎥 **Webcam ao vivo** com FPS, resolução, troca de câmera e tela amigável quando o acesso é negado;
- 🙂 **Expressões faciais** (feliz/neutro-triste) com confiança e barras de probabilidade,
  landmarks desenhados sobre o vídeo, pose da cabeça (yaw/pitch/roll) e direção do olhar;
- 🍕 **Detecção de alimentos e bebidas** (classes COCO: pizza, sanduíche, banana, copo, garrafa…);
- 🤚 **Eventos de comportamento** por regras: mão próxima à boca (sustentada) + objeto relevante
  -> _comendo_/_bebendo_;
- 🔗 **Correlação emoção × alimentação**: "Expressão estimada: sorrindo enquanto come pizza.";
- 📊 **Dashboard** com estatísticas (tempo por emoção, predominante), gráfico temporal,
  distribuição e linha do tempo de eventos;
- 💾 **Persistência local** em IndexedDB (amostras, eventos e o vídeo da sessão, gravado
  continuamente em WebM), o histórico sobrevive ao recarregar a página;
- 📄 **Exportação CSV, JSON e vídeo**: (WebM; ou um `.zip` com um arquivo por gravação, se a
  sessão tiver sido encerrada e reiniciada mais de uma vez), apenas quando solicitada;
- 🔒 **Estatísticas ocultas por padrão**: o painel de análise (gráficos, linha do tempo,
  emoção/comportamento/objetos) só aparece após uma senha; por padrão só o vídeo é exibido;
- ▶️⏹️ **Encerrar/Iniciar sessão**: encerrar libera a câmera e pausa a análise; iniciar sempre
  começa do zero (apaga amostras, eventos e vídeo anteriores) e pede a permissão da câmera;
- 🌗 **Painel de opções**: Tema claro/escuro, tela cheia, screenshot (vídeo + detecções);
- 🖥️ **Pacote desktop Windows** opcional (`npm run package:win`), app de desktop nativo
  (Electron) empacotado num único `.exe` portátil, com janela e ícone próprios, nada para instalar.

## Tecnologias

| Camada       | Tecnologia                                                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Frontend     | React 19 · TypeScript (strict) · Vite · Tailwind CSS v4 · shadcn/ui;                                                                |
| IA / Visão   | MediaPipe Tasks Vision — Face Landmarker (478 pontos + 52 blendshapes), Hand Landmarker, Object Detector (EfficientDet-Lite2/COCO); |
| Emoções      | Classificador sobre blendshapes + suavização EMA + histerese (backend plugável);                                                    |
| Gráficos     | Recharts;                                                                                                                           |
| Persistência | IndexedDB (`idb`);                                                                                                                  |
| Qualidade    | ESLint · Prettier.                                                                                                                  |

Os modelos (`.task`/`.tflite`) ficam em `public/models` e o runtime WASM do MediaPipe é
embutido no bundle (importado do próprio pacote npm), a aplicação não faz nenhuma
requisição externa em runtime.

## Como executar?

Pré-requisito: Node.js 20+ (LTS);

```bash
npm install          # instala as dependências
npm run dev          # servidor de desenvolvimento (http://localhost:5173)(talvez necessite usar 'npm.cmd run dev' no Windows)
npm run build        # build de produção (dist/)
npm run lint         # ESLint
```

Teste automatizado de fumaça (Edge headless com webcam simulada, valida carga dos modelos e
ausência de erros de runtime):

```bash
node scripts/smoke-test.mjs captura.png http://localhost:5173/
```

Os modelos de IA já estão em `public/models/`. Caso precise baixá-los novamente:

```
https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task
https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task
https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/float16/latest/efficientdet_lite2.tflite
```

Navegadores recomendados: **Chrome/Edge** recentes (delegate GPU no worker). Em navegadores sem
suporte, o sistema cai automaticamente para CPU/WASM (pode diminuir o desempenho).

### Pacote desktop para Windows

Gera um único `.exe` portátil — um app de desktop de verdade (Electron), com janela, ícone e
splash de abertura próprios, e não uma página aberta no navegador instalado. Nada para instalar,
quem recebe só dá duplo clique:

```bash
npm run package:win
```

Isso builda a versão de produção, gera o ícone do app a partir de `public/favicon.svg`, e
empacota tudo (incluindo um runtime Chromium/Node.js embutido) num único `.exe` autoextraível
(via `electron-builder`, alvo NSIS "portable" — as ferramentas de build são baixadas e cacheadas
automaticamente na primeira execução). O resultado é gravado em `releases/`, sem nunca
sobrescrever um arquivo já existente ali. Detalhes em
[scripts/package-windows.mjs](scripts/package-windows.mjs),
[scripts/build-icon.mjs](scripts/build-icon.mjs) e
[electron/main.cjs](electron/main.cjs).

Para testar localmente sem gerar o pacote completo, `npm run electron:start` abre o app direto a
partir de `dist/` numa janela Electron.

## Arquitetura

```
Webcam (getUserMedia)
   │  ImageBitmap por frame (transferable, com backpressure)
   ▼
vision.worker.ts (Web Worker — fora da thread da UI)
   ├─ FaceLandmarker     landmarks, blendshapes, pose da cabeça, olhar
   ├─ HandLandmarker     pontas dos dedos
   └─ ObjectDetector     alimentos/bebidas (throttle ~3 Hz)
   ▼
AnalysisPipeline (main thread)
   ├─ EmotionClassifier  (blendshapes → feliz/neutro-triste, EMA + histerese)
   ├─ BehaviorEngine     (FSM: mão↔boca sustentada + objeto ⇒ comendo/bebendo)
   ├─ CorrelationEngine  (emoção × evento ⇒ frases de contexto + timeline)
   └─ StorageService     (IndexedDB: amostras 2 Hz + eventos + vídeo WebM contínuo)
   ▼
eventBus (pub/sub) ──► UI React (painéis com throttle, overlay via rAF)
```

**Decisão de performance:** dados por-frame nunca passam pelo estado do React. O Context API
gerencia apenas estado de aplicação (tema, sessão, configurações); o overlay lê o último
resultado via `ref` em `requestAnimationFrame`;

**Modelos plugáveis:** os caminhos/opções ficam em `src/models/modelConfig.ts` e o backend de
emoções implementa a interface `EmotionBackend`, trocar um modelo não exige mudanças na
arquitetura.

## Privacidade

- Toda a análise ocorre **localmente** no navegador (WebAssembly/WebGPU);
- O **vídeo da sessão é gravado continuamente** (WebM), junto com as estimativas numéricas
  (probabilidades de emoção e eventos), tudo fica salvo apenas no IndexedDB do próprio
  navegador, nada é enviado a servidores;
- Os dados **só saem do navegador** quando o usuário clica em Exportar (CSV/JSON/vídeo);
- **Encerrar a sessão** libera a câmera e pausa a gravação; **iniciar uma nova sessão** apaga
  permanentemente os dados da sessão anterior (amostras, eventos e vídeo) antes de começar;
- As estatísticas e painéis de análise ficam **ocultos por padrão** e só aparecem após uma senha;
- O aviso de privacidade é exibido no primeiro acesso e pode ser reaberto no cabeçalho.

## Créditos

Projeto de Pesquisa Acadêmica ([FAPERGS](https://fapergs.rs.gov.br/inicial)). Modelos: [MediaPipe](https://developers.google.com/mediapipe)
(Apache 2.0), classes de objetos do dataset [COCO](https://cocodataset.org/).
