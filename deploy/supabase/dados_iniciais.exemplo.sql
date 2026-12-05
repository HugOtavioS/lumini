-- Lumini — carga inicial de uma empresa real no banco (RF29: enquanto o gestor
-- não cadastra a equipe pelo painel, os usuários iniciais vêm de script).
--
-- Use só se NÃO quiser os dados de demonstração (LUMINI_SEED=nao no .env da
-- API). Troque os valores entre <...> e gere o hash de cada senha com:
--
--   node apps/api/scripts/hash-senha.mjs 'senha-provisoria'
--
-- NÃO suba este arquivo preenchido para o Git (tem e-mails e hashes reais).

BEGIN;

INSERT INTO empresa (id_empresa, razao_social, nome_fantasia, cnpj)
VALUES ('emp-<slug>', '<Razão Social Ltda>', '<Nome Fantasia>', '<00000000000000>')
ON CONFLICT (id_empresa) DO NOTHING;

-- Plano Freemium: 25 propostas por mês (RN05).
INSERT INTO assinatura (id_assinatura, id_empresa, tipo_plano, limite_propostas_mes, status, inicio_em)
VALUES ('ass-<slug>', 'emp-<slug>', 'Freemium', 25, 'Ativa', now())
ON CONFLICT (id_empresa) DO NOTHING;

-- Parâmetros comerciais com os valores padrão (o gestor ajusta no painel).
INSERT INTO parametro_comercial (id_empresa, updated_at, updated_by)
VALUES ('emp-<slug>', now(), 'carga-inicial')
ON CONFLICT (id_empresa) DO NOTHING;

-- Gestor comercial (painel web) e técnicos (app).
INSERT INTO usuario (id_usuario, id_empresa, nome, email, senha_hash, papel, telefone) VALUES
  ('ges-<slug>-1', 'emp-<slug>', '<Nome do Gestor>',  '<gestor@empresa.com.br>',  '<scrypt$...>', 'Gestor',  '<(12) 90000-0000>'),
  ('tec-<slug>-1', 'emp-<slug>', '<Nome do Técnico>', '<tecnico@empresa.com.br>', '<scrypt$...>', 'Tecnico', '<(12) 90000-0000>')
ON CONFLICT (id_usuario) DO NOTHING;

COMMIT;
