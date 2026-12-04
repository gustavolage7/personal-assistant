# Etapa 7 — Saúde (somente registros de teste, sem anexos)

## Meta
Validar as telas de organização de consultas, medicamentos, históricos pessoais/familiares e exames **descritivos** usando exemplos fictícios ou genéricos. Não armazenar PDFs, imagens, receitas, documentos nem dados clínicos reais. Não oferecer diagnóstico ou aconselhamento médico.

## Aviso adicional do módulo
Exibir antes de primeiro uso do módulo e manter link visível:
> Esta é uma versão Beta. Não registre diagnósticos, sintomas íntimos, tratamentos ou medicamentos reais, dados de familiares, números de documentos ou resultados de exames. Use exemplos fictícios ou genéricos como “Ir ao médico” e “Exame de rotina”. Não há envio de arquivos nesta versão.
Registrar aceite/ciência conforme decisão de UX; não confundir com autorização legal de tratamento de dados reais. Em testes, preferir perfis fictícios inclusive para criança.

## Telas e fluxos
1. **Consultas:** título genérico, data e horário, especialidade opcional, local genérico, observação opcional, status agendada/realizada/cancelada; configuração opcional de lembrete in-app.
2. **Medicamentos (simulados):** rótulo genérico/ficcional, data de início/fim, frequência/descritivo, indicado por (opcional e fictício), status histórico/atual; distinguir medicamento prescrito de efetivamente utilizado para futura versão, mas não pedir posologia real no Beta.
3. **Histórico pessoal/familiar:** itens categorizados com descrições genéricas e marcadores 'exemplo'; relacionamentos familiares opcionais sem exigir dados da família real; datas aproximadas quando necessário.
4. **Exames (metadados fictícios):** nome genérico, data, status solicitado/realizado, descrição curta; botão 'Anexar PDF' **não aparece**. Se houver indicação visual, marcar 'disponível na versão futura' sem upload.
5. **Perfil gerenciado:** ao registrar para criança fictícia, escolher sujeito, com `created_by_user_id` do responsável e verificação de autorização. Não criar login para o perfil gerenciado.

## Integração com Agenda e notificações
- Criar evento na Agenda **somente se o usuário ativar opção explícita**. Não duplicar consulta/evento quando salvar repetidamente.
- Lembretes de consultas e simulações de medicamentos (caso incluídos) apenas dentro do aplicativo; sem e-mail, push ou recomendações clínicas automáticas.
- Privado por padrão. Um pai administrar perfil gerenciado requer concessão explícita/autorização legal na configuração de grupo; admin do grupo sozinho não recebe acesso a qualquer registro pessoal de terceiro.

## Dados sugeridos
- `health_appointments(id, owner_user_id, subject_managed_profile_id nullable, created_by_user_id, group_id nullable, visibility, title, specialty nullable, starts_at, status, generic_notes nullable)`.
- `health_medication_history(id, owner_user_id, subject_managed_profile_id nullable, created_by_user_id, label, category prescribed/taken/other, started_on, ended_on nullable, generic_notes)`.
- `health_history_items(id, owner_user_id, subject_managed_profile_id nullable, created_by_user_id, scope personal/family, relation_label nullable, category, generic_description, occurred_on nullable)`.
- `health_exams(id, owner_user_id, subject_managed_profile_id nullable, created_by_user_id, name, occurred_on nullable, status, generic_notes)`.
- `health_agenda_links(appointment_id, agenda_event_id, unique(appointment_id))` e ACLs específicas se necessário.
- **Nenhuma coluna para blob/storage_url/upload token** nesta etapa.

## Segurança e privacidade
- RLS rigoroso em tabelas e subconsultas, controle de autorização por sujeito/perfil gerenciado, teste de acesso cruzado.
- Não indexar conteúdos médicos para mecanismos públicos, não expor em dashboard familiar ou notificações compartilhadas sem permissão.
- Administração da plataforma não recebe, por padrão, tela para navegar históricos médicos de usuários. Auditoria apenas metadata necessária.
- Não recomendar medicamentos, calcular riscos, inferir reincidências ou produzir aconselhamento clínico; essas ideias ficam em estudo de produto futuro e exigiriam projeto próprio.

## Aceite
- Usuário cria/edita/remove exemplos genéricos de consultas, medicamentos simulados, histórico e exame sem arquivos.
- Avisos presentes no primeiro uso e no menu; uploads impossíveis por UI e API.
- Consulta pode permanecer somente em Saúde ou ser vinculada opcionalmente à Agenda, sem duplicações.
- Registros privados não aparecem a membros do mesmo grupo; responsáveis autorizados podem registrar para perfil gerenciado, com autoria rastreável.
- Testes nunca exigem CPF, resultados reais ou dados bancários.
