CHRISTMAS RUN — A NOITE DE NATAL
================================

COMO EXECUTAR
1. Extraia a pasta CHRISTMAS-RUN.
2. Abra a pasta no Visual Studio Code.
3. Instale a extensão "Live Server" (Ritwick Dey).
4. Clique com o botão direito em index.html e escolha "Open with Live Server".
5. O jogo será aberto no Chrome/Edge.

IMPORTANTE
- É necessário estar conectado à internet para carregar o Three.js e as fontes externas.
- O jogo utiliza Three.js via CDN e renderização 3D no navegador.
- Abrir o index.html com duplo clique NÃO funciona (módulos JavaScript exigem servidor): use o Live Server.
- O cadastro e o ranking desta versão ficam no localStorage do navegador e computador atual.
- Ainda não existe sincronização entre computadores. Para ranking online real, conectar Firebase e implementar validação segura no servidor/Cloud Functions.
- O telefone é usado apenas para impedir duplicidade local nesta demonstração. Não há SMS nem confirmação de titularidade.
- Os dados ficam no navegador. Não use dados pessoais reais em demonstrações públicas; para apresentação, prefira dados fictícios.

CONTROLES
← / → ou A / D: trocar de pista
↑ ou W: pular
↓ ou S: deslizar (no ar, mergulha mais rápido)
Espaço ou P: pausa
No celular: deslize para os lados, para cima ou para baixo.

PERSONAGENS
ALEX  Equilibrado
LUNA  Ágil (troca de pista mais rápido e pula mais alto)
NOEL  Protetor (Papai Noel redondo e gordinho; começa com 1 proteção contra batidas)

OBSTÁCULOS
Caixas e presentes baixos: pule por cima.
Arcos de bengala doce: deslize por baixo.
Bonecos de neve e torres de presentes: troque de pista.
Cada presente coletado vale 50 pontos; cada metro vale 1 ponto.

ESTRUTURA
index.html       Estrutura das telas
css/style.css   Aparência, menus e HUD
js/main.js      Cena 3D, personagem, controles, obstáculos, itens e pontuação

PERSONALIZAÇÃO
No arquivo js/main.js, procure:
- makeNoel(): o Papai Noel (tamanho da barriga, barba, cores do gorro)
- CHARACTERS: velocidade de troca de pista, altura do pulo e proteção de cada personagem
- buildLowObstacle() / buildBlockObstacle() / buildHighObstacle(): modelos dos obstáculos
- spawnWave(): frequência e variedade de obstáculos
- updatePlaying(): velocidade inicial e limite (procure por game.speed)
