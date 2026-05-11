# PRD — Quiz Web sobre GitHub Copilot (Verdadeiro ou Falso)

## 1) Resumo executivo
Criar um quiz web de perguntas **Verdadeiro ou Falso** sobre GitHub Copilot, com progressão de dificuldade de **iniciante (negócio)** até **avançado (técnico)**.

O produto deve ser simples, rápido e engajador, com feedback imediato por pergunta, pontuação final e trilhas de aprendizado por nível.

---

## 2) Contexto e problema
Times de negócio e tecnologia ainda possuem dúvidas sobre:
- O que o Copilot faz e o que não faz.
- Como medir valor no dia a dia.
- Boas práticas de segurança, privacidade e uso responsável.
- Capacidades avançadas no fluxo de desenvolvimento.

Hoje o onboarding costuma ser informal e inconsistente.

---

## 3) Objetivos de negócio
### Objetivo principal
Acelerar o entendimento e adoção responsável de GitHub Copilot por meio de um quiz didático e progressivo.

### Objetivos secundários
- Padronizar conhecimento básico e intermediário.
- Aumentar confiança de uso em público não técnico e técnico.
- Criar material reutilizável para onboarding interno.

### Métricas de sucesso (KPIs)
- Taxa de conclusão do quiz >= 70%.
- Média de acerto geral >= 65% após 30 dias.
- Tempo médio de sessão entre 4 e 10 minutos.
- Taxa de retorno (7 dias) >= 20%.
- NPS da experiência >= 40.

---

## 4) Público-alvo
1. **Iniciante (negócio):** pessoas de produto, operações, comercial, RH, liderança.
2. **Intermediário:** analistas e profissionais que usam ferramentas digitais diariamente.
3. **Avançado (técnico):** devs, QA, DevOps, tech leads.

---

## 5) Escopo
### Em escopo (MVP)
- Quiz web responsivo com perguntas de Verdadeiro/Falso.
- 3 níveis de dificuldade: Iniciante, Intermediário, Avançado.
- Seleção de nível manual (usuário escolhe) e modo progressivo (desbloqueio por desempenho).
- Banco inicial com 45 perguntas (15 por nível).
- Feedback imediato (correto/incorreto + explicação curta).
- Em caso de erro, exibir explicitamente a alternativa correta na hora.
- Timer por pergunta (configurável, ex.: 15s).
- Sistema de pontuação com bônus de velocidade e streak de acertos.
- Pontuação final e resumo por nível.
- Tela de revisão com respostas e justificativas.
- Opção de salvar nickname ao final da partida.
- Ranking/Leaderboard persistido em banco (Top pontuações).
- Reiniciar quiz e opção de jogar por nível.
- Integração com Supabase para persistência de partidas e ranking.

### Fora de escopo (fase futura)
- Login completo com provedores externos (OAuth).
- Gamificação avançada além de pontuação/streak/ranking (badges, missões, temporadas).
- Banco dinâmico via CMS externo.
- Multilíngue completo (apenas PT-BR no MVP).

---

## 6) Brainstorm estruturado (descoberta)

## 6.1 Hipóteses iniciais
- Perguntas curtas + explicação objetiva aumentam retenção.
- Dividir por níveis reduz frustração em iniciantes.
- Mostrar explicação após cada resposta melhora aprendizado.

## 6.2 Perguntas-chave de produto
- O quiz é para avaliação, treinamento ou ambos?
- Qual o mínimo de precisão exigido por nível para “aprovação”?
- Devemos permitir pular perguntas no MVP?
- Qual tom da linguagem (formal, leve, corporativo)?

## 6.3 Experimentos recomendados
- A/B: feedback imediato vs feedback somente no final.
- A/B: 10 vs 15 perguntas por nível.
- A/B: tempo livre vs cronômetro por pergunta.

## 6.4 Proposta de progressão pedagógica
- **Nível 1 (Negócio):** valor, limitações gerais, produtividade, boas práticas de uso.
- **Nível 2 (Intermediário):** fluxo de trabalho, contexto, qualidade de prompts, revisão.
- **Nível 3 (Avançado):** segurança, governança, qualidade de código, integração no ciclo de dev.

---

## 7) Requisitos funcionais
1. O usuário pode escolher nível ou modo completo.
2. Cada pergunta possui:
   - enunciado,
   - resposta correta (`true`/`false`),
   - explicação curta,
   - categoria,
   - nível.
3. O sistema deve mostrar feedback imediato.
4. Em caso de resposta incorreta, o sistema deve exibir a resposta correta da pergunta.
5. O sistema deve aplicar timer por pergunta e registrar tempo de resposta.
6. O sistema deve calcular pontuação:
   - total geral,
   - por nível,
  - percentual,
  - bônus por velocidade,
  - bônus por streak de acertos consecutivos.
7. O sistema deve exibir resultado final com recomendações de estudo.
8. O sistema deve permitir salvar nickname ao final da partida para registrar no ranking.
9. O sistema deve salvar e consultar ranking (Top 10/Top 50) no Supabase.
10. O sistema deve permitir reiniciar tentativa.
11. O sistema deve funcionar em desktop e mobile.

---

## 8) Requisitos não funcionais
- **Performance:** primeira carga < 2s em rede padrão.
- **Acessibilidade:** contraste adequado, navegação por teclado, foco visível, labels ARIA.
- **Usabilidade:** fluxo completo em até 3 cliques para iniciar.
- **Confiabilidade:** resultados corretos sem perda de estado durante sessão.
- **Manutenibilidade:** perguntas em JSON separado do código da UI.
- **Backend as a Service:** conexão obrigatória com Supabase (PostgreSQL + API).
- **Segurança:** uso de variáveis de ambiente para chaves e políticas RLS habilitadas.

---

## 9) Conteúdo inicial do quiz (estrutura)

## 9.1 Categorias sugeridas
- Conceitos básicos
- Valor de negócio
- Limitações e expectativas
- Boas práticas de uso
- Segurança e privacidade
- Qualidade de código e revisão

## 9.2 Exemplo de 15 perguntas por nível (MVP = 45)

### Nível Iniciante (amostras)
1. “GitHub Copilot substitui totalmente a revisão humana de código.” (F)
2. “Copilot pode acelerar tarefas repetitivas.” (V)
3. “Copilot sempre gera a melhor solução possível na primeira sugestão.” (F)
4. “É importante validar a saída gerada antes de usar.” (V)
5. “Copilot é útil apenas para quem é sênior.” (F)

### Nível Intermediário (amostras)
1. “Quanto melhor o contexto e instrução, melhor tende a ser a resposta.” (V)
2. “Aceitar sugestões sem teste pode introduzir bugs.” (V)
3. “Prompts vagos normalmente geram respostas mais precisas.” (F)
4. “Copilot pode ajudar em documentação e testes.” (V)
5. “Toda sugestão gerada já está pronta para produção.” (F)

### Nível Avançado (amostras)
1. “Mesmo com IA, políticas de segurança e compliance continuam obrigatórias.” (V)
2. “Dados sensíveis podem ser compartilhados sem restrição em prompts.” (F)
3. “Resultados devem ser analisados sob perspectiva de qualidade e manutenção.” (V)
4. “Copilot elimina completamente a necessidade de testes automatizados.” (F)
5. “Uso responsável inclui revisão de licenças e conformidade quando aplicável.” (V)

> Observação: o time deve revisar e calibrar o conteúdo para aderência às políticas internas da organização.

---

## 10) UX / Jornadas
### Jornada principal
1. Tela inicial
2. Escolha de nível (ou completo)
3. Sequência de perguntas V/F com cronômetro por questão
4. Feedback imediato (incluindo resposta correta quando houver erro)
5. Resultado final
6. Salvar nickname (opcional) no ranking
7. Revisão e recomendações

### Componentes de interface
- `Home`
- `LevelSelector`
- `QuestionCard`
- `ProgressBar`
- `InstantFeedback`
- `ResultSummary`
- `NicknameModal`
- `Leaderboard`
- `ReviewAnswers`

---

## 11) Regras de negócio
- Cada pergunta vale 1 ponto.
- Sem penalidade por erro.
- Pontuação por questão com fator de tempo e streak:
  $$
  	ext{pontos\_questao} = 100 \cdot \mathbf{1}_{\text{acerto}} + \text{bonus\_tempo} + \text{bonus\_streak}
  $$
- Nota percentual: $\text{score\_%} = \frac{\text{acertos}}{\text{total}} \times 100$.
- Faixas de desempenho:
  - 0–49%: Iniciante
  - 50–79%: Em evolução
  - 80–100%: Bom domínio

---

## 12) Especificação técnica (MVP)

## 12.1 Stack sugerida
- Front-end: React + TypeScript + Vite
- Estilo: CSS Modules ou Tailwind
- Estado: React state local (`useState`/`useReducer`)
- Persistência: Supabase (ranking, partidas, respostas) + `localStorage` apenas para estado temporário de sessão
- Deploy: Vercel (front-end) + Supabase (banco e API)
- Testes: Vitest + Testing Library

## 12.2 Estrutura de projeto sugerida
- `src/data/questions.pt-BR.json`
- `src/types/quiz.ts`
- `src/components/*`
- `src/pages/*`
- `src/utils/scoring.ts`
- `src/hooks/useQuiz.ts`
- `src/lib/supabase.ts`
- `supabase/migrations/*`

## 12.3 Integração com Supabase (obrigatória)
- Configurar projeto Supabase com URL e anon key via variáveis:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Criar tabelas mínimas:
  - `quizzes` (metadados)
  - `questions` (banco de perguntas)
  - `attempts` (resultado por tentativa)
  - `attempt_answers` (respostas por pergunta)
  - `leaderboard` (nickname, score, duração, data)
- Habilitar RLS e políticas para leitura pública do ranking e escrita controlada de tentativas.

## 12.4 Modelo de dados (JSON)
```json
{
  "id": "q001",
  "level": "beginner",
  "category": "conceitos-basicos",
  "statement": "Copilot substitui totalmente revisão humana.",
  "answer": false,
  "explanation": "Copilot apoia produtividade, mas revisão humana continua essencial."
}
```

## 12.5 Regras de validação técnica
- IDs únicos por pergunta.
- Cada nível com mínimo de 15 perguntas.
- `statement` com 20–180 caracteres.
- `explanation` com 30–240 caracteres.

## 12.6 Telemetria mínima
Eventos:
- `quiz_started`
- `question_answered`
- `quiz_completed`
- `quiz_restarted`
- `nickname_saved`
- `leaderboard_viewed`

Propriedades:
- `level`, `questionId`, `isCorrect`, `score`, `durationSec`, `responseTimeMs`, `streak`, `nickname`.

## 12.7 Deploy e ambiente
- Provedor de deploy: Vercel.
- Banco de dados e API: Supabase.
- Configurar variáveis de ambiente no projeto Vercel:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Pipeline mínimo: push em `main` gera deploy automático em produção.
- Ambiente de preview por Pull Request habilitado no Vercel.

---

## 13) Critérios de aceite (Definition of Done)
1. Usuário finaliza quiz completo sem erros de fluxo.
2. Pontuação e percentual calculados corretamente.
3. Feedback e explicações exibidos em 100% das perguntas, incluindo resposta correta quando houver erro.
4. Timer por pergunta funcionando e impactando bônus de pontuação.
5. Usuário consegue salvar nickname ao final e aparecer no ranking.
6. Dados de tentativas e ranking persistidos no Supabase.
7. Aplicação publicada na Vercel com conexão funcional ao Supabase.
8. Interface responsiva em mobile e desktop.
9. Cobertura de testes de regras principais >= 70%.
10. Conteúdo separado da UI em arquivo JSON.

---

## 14) Plano de entregas
### Fase 1 (MVP, 1–2 semanas)
- Estrutura do app
- Motor do quiz
- 45 perguntas iniciais
- Resultado e revisão

### Fase 2 (evolução)
- Analytics avançado
- Randomização adaptativa
- Modo treinamento vs avaliação

---

## 15) Riscos e mitigação
- **Risco:** perguntas ambíguas.  
  **Mitigação:** revisão por comitê (negócio + técnico).
- **Risco:** percepção de “prova difícil”.  
  **Mitigação:** trilha por nível e feedback educativo.
- **Risco:** desatualização de conteúdo.  
  **Mitigação:** revisão trimestral do banco de perguntas.

---

## 16) Prompt de implementação para Copilot (consumo direto)
Construir uma aplicação web de quiz Verdadeiro/Falso sobre GitHub Copilot com React + TypeScript + Vite.

Requisitos:
- Tela inicial com escolha de modo: iniciante, intermediário, avançado, completo.
- Carregar perguntas de arquivo JSON local.
- Exibir 1 pergunta por vez com botões Verdadeiro/Falso e cronômetro por pergunta.
- Mostrar feedback imediato (certo/errado + explicação) e, se errar, mostrar a resposta correta.
- Barra de progresso.
- Tela final com total de acertos, percentual, classificação e opção de salvar nickname.
- Persistir ranking no Supabase e exibir leaderboard.
- Tela de revisão com todas as perguntas respondidas.
- Botão para reiniciar quiz.
- Persistir dados principais no Supabase e estado temporário da sessão em localStorage.
- Preparar deploy na Vercel com variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
- Aplicar acessibilidade básica (ARIA, foco, teclado).
- Criar testes unitários para cálculo de pontuação e fluxo principal.

Entregáveis:
- Código-fonte organizado por componentes.
- JSON com 45 perguntas (15 por nível).
- README com instruções para rodar e testar.

---

## 17) Próximos passos sugeridos
1. Validar este PRD com stakeholders (negócio + técnico).
2. Aprovar banco inicial de perguntas.
3. Iniciar implementação do MVP.
4. Rodar piloto com 10–20 usuários.
5. Ajustar dificuldade com base em dados reais.
