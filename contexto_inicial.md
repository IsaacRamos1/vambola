# Contexto do Projeto: Releitura de Gestão Esportiva & Simulação Tática

## 1. Visão Geral do Projeto
Este projeto é uma releitura moderna para navegador de um clássico jogo social de futebol e gestão de clubes (inspirado no estilo do *Bola Social Soccer*). 

O jogador assume o papel de dirigente e técnico de um clube de futebol, sendo responsável pela identidade da equipe, infraestrutura do complexo esportivo, finanças, patrocinadores e evolução dos atletas. **Diferencial principal desta releitura:** em vez de controlar os jogadores manualmente pelo teclado em tempo real, as partidas são resolvidas por um **motor de simulação tática e estatística**, mais realista, determinístico/equilibrado e menos dependente de aleatoriedade pura.

---

## 2. Pilares do Jogo (Core Gameplay Loop)

1. **Identidade & Gestão do Clube:**
   - Criação e personalização do clube: nome, escudo (combinação de formas/cores) e uniformes (principal e reserva).
   - Gestão financeira: controle de receitas (bilheteria, premiações, patrocínios) e despesas (salários, manutenção de estruturas, treinamentos).
   - **Patrocinadores:** contratos com marcas fictícias/genéricas que oferecem bônus fixos por partida ou metas de desempenho (ex.: vitórias consecutivas, gols marcados).

2. **Complexo Esportivo & Evolução de Infraestrutura:**
   - Visão geral do complexo (estilo mapa/dashboard isométrico ou interativo) onde o jogador visualiza e evolui construções:
     - **Estádio e Arquibancadas:** evoluções por setores (Norte, Sul, Leste, Oeste), aumentando capacidade de público e renda de bilheteria.
     - **Gramado e Iluminação:** reduz risco de lesões e melhora a qualidade do passe na simulação.
     - **Centro de Treinamento (CT):** desbloqueia treinos mais eficientes e acelera o ganho de atributos dos jogadores.
     - **Departamento Médico / Fisioterapia:** acelera a recuperação de condicionamento físico entre partidas.
     - **Prédio Administrativo / Marketing:** aumenta o valor e a variedade de contratos de patrocínio disponíveis.

3. **Elenco, Atributos & Treinamento:**
   - Jogadores possuem posições definidas (GOL, ZAG, LAT, MEI, ATA) e atributos numéricos (ex.: `1` a `100`):
     - **Técnicos:** Passe, Finalização, Drible, Desarme, Defesa (Goleiro).
     - **Físicos/Mentais:** Velocidade, Resistência (Stamina), Visão de Jogo, Condicionamento Atual (`0%` a `100%`).
   - Sistema de treino focado em atributos específicos, consumindo recursos financeiros e energia.

4. **Modos de Jogo:**
   - **Amistosos:** partidas rápidas contra clubes controlados pela IA para testar táticas e gerar renda básica.
   - **Ligas e Torneios (Copas):** competições com tabela de pontos corridos ou mata-mata com premiações progressivas.
   - **Modo Mundial (Inspirado no *World Battle*):** eventos especiais/sazonais onde o jogador representa ou enfrenta seleções nacionais em disputas globais por pontos e prestígio.

---

## 3. Especificação do Motor de Simulação de Partidas
A partida deve substituir os controles manuais por uma **simulação tática transparente e justa**, onde as decisões pré-jogo e durante o intervalo realmente importam:

- **Fatores que influenciam o resultado:**
  1. **Força por Setor:** média ponderada dos atributos de Defesa, Meio-Campo e Ataque de cada equipe.
  2. **Tática e Formação:** esquemas (ex.: `4-4-2`, `4-3-3`, `3-5-2`) e posturas (Defensiva, Equilibrada, Ofensiva, Contra-Ataque, Pressão Alta) com vantagens e desvantagens entre si.
  3. **Fator Casa & Infraestrutura:** bônus proporcional ao nível do estádio, gramado e ocupação da torcida.
  4. **Condicionamento e Entrosamento:** jogadores cansados perdem eficiência no segundo tempo; times mantidos juntos ganham bônus de entrosamento.
  5. **Variância Controlada:** eventos imprevisíveis (chutes na trave, falhas individuais, pênaltis) existem, mas possuem peso menor que a superioridade tática e técnica.

- **Apresentação da Partida (UX):**
  - Tela de transmissão em tempo real simulado (`0'` a `90'`), com controle de velocidade (`1x`, `2x`, `4x` e `Simular Resultado`).
  - Campo 2D simplificado/radar mostrando a zona da bola (Defesa, Meio, Ataque) e a posse.
  - Feed de narração lance a lance com estatísticas ao vivo (posse de bola, finalizações, chutes no alvo, escanteios, cartões) e possibilidade de fazer substituições ou mudar a tática durante o jogo.

---

## 4. Diretrizes Técnicas para o Agente (Antigravity)

- **Stack Sugerida (MVP Web):**
  - **Frontend:** React + TypeScript + Vite + Tailwind CSS (interface limpa, responsiva e modular).
  - **Estado e Persistência:** Zustand ou Context API com persistência inicial em `localStorage` (exportável/importável em JSON) para facilitar testes sem necessidade imediata de backend complexo.
  - **Motor de Simulação:** Módulo TypeScript puro e desacoplado da UI (`src/engine/matchSimulator.ts`), permitindo rodar testes unitários automatizados (Vitest) para validar equilíbrio estatístico.

- **Prioridades de Implementação (Fases):**
  - **Fase 1 (Core Engine):** Criar modelos de dados (Clube, Jogador, Estádio, Tática) e o simulador de partidas com testes automatizados comprovando que times superiores vencem na maioria das vezes sem placares irreais.
  - **Fase 2 (UI de Gestão & Complexo):** Construir a tela principal do complexo esportivo (upgrades de estádio e prédios), tela de elenco/treino e contratos de patrocínio.
  - **Fase 3 (Tela de Partida & Competições):** Implementar o visualizador de partida ao vivo (radar + feed de lances + ajustes táticos) e o sistema de Liga/Copa + Modo Mundial.

---

## 5. Instrução Inicial para o Agente
> "Leia este arquivo `PROJECT_CONTEXT.md` completamente antes de propor qualquer código. Crie um plano de implementação dividido nas fases descritas acima, começando pela **Fase 1**: estruturar o projeto React + TypeScript + Vite + Tailwind e implementar o módulo desacoplado do simulador de partidas (`matchSimulator.ts`) acompanhado de testes unitários que validem o realismo e o equilíbrio dos resultados."