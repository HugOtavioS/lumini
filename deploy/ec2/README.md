# Lumini — API e painel na EC2, banco no Supabase

Arquitetura: **app (SQLite no celular) → API na EC2 → PostgreSQL no Supabase**. O painel web fica na mesma
EC2, servido pelo nginx: `/` é o painel e `/api/` é a API.

Antes, crie o banco seguindo [`deploy/supabase/README.md`](../supabase/README.md) e tenha em mãos o endereço
do **Session pooler** e o certificado `prod-ca-2021.crt`.

Os comandos abaixo são para **Ubuntu** (usuário `ubuntu`). No Amazon Linux 2023 (usuário `ec2-user`), veja
as diferenças no fim.

| O quê | Onde |
|---|---|
| Banco (tabelas, dados) | Supabase |
| API NestJS + painel web (nginx) | EC2 |
| `apps/api/.env` (senha do banco, JWT_SECRET) | só na EC2, nunca no Git |
| `apps/mobile/.env.local` (endereço da API) | no PC que gera o app |

---

## 1. Console da AWS

1. **EC2 → Launch instance**: Ubuntu 24.04, **t3.micro**, key pair `lumini.pem`.
2. Security group `lumini-api-sg`, entrada: **SSH 22** do seu IP; **HTTP 80** e **HTTPS 443** de qualquer lugar.
3. **Elastic IP**: associe um à instância, para o endereço não mudar ao reiniciar.

O Supabase fica fora da AWS e aceita conexão de qualquer IP com usuário e senha. Não há regra de rede a criar.

## 2. Preparar a EC2

```bash
ssh -i lumini.pem ubuntu@ELASTIC_IP

curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
sudo apt-get install -y nodejs nginx postgresql-client unzip git

# 1 GB de swap (a t3.micro tem só 1 GB de RAM)
sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile && echo '/swapfile swap swap defaults 0 0' | sudo tee -a /etc/fstab
node -v   # v22.x
```

## 3. Código

Pelo Git (repositório privado: usuário + *personal access token* como senha):
```bash
git clone -b NOME_DA_BRANCH https://github.com/HugOtavioS/lumini.git ~/lumini
```
ou enviando um zip do seu PC (`scp -i lumini.pem lumini.zip ubuntu@ELASTIC_IP:~` e `unzip -q lumini.zip -d ~/lumini`).

```bash
cd ~/lumini
npm ci -w @lumini/api -w @lumini/web --no-audit --no-fund   # só API e painel (sem o app mobile)
```

Envie também o certificado do Supabase (no seu PC):
```bash
scp -i lumini.pem prod-ca-2021.crt ubuntu@ELASTIC_IP:~/lumini/deploy/supabase/
```

## 4. Configurar a API

```bash
cp deploy/ec2/api.env.exemplo apps/api/.env
openssl rand -hex 32          # copie o resultado para JWT_SECRET
nano apps/api/.env            # DATABASE_URL (Session pooler), JWT_SECRET, DB_SSL_CA
```

Teste o banco antes de subir a API:
```bash
psql "postgres://postgres.SEU_PROJECT_REF:SENHA@aws-0-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require" -c 'select 1'
```

Primeira subida, em primeiro plano (aplica o schema e, com `LUMINI_SEED=sim`, cria os dados de demonstração):
```bash
cd apps/api && npm run start
# deve mostrar: Lumini API em http://localhost:3000  (banco: PostgreSQL aws-0-...pooler.supabase.com:5432)
# Ctrl+C para parar
cd ~/lumini
```

## 5. API como serviço (sobe sozinha e reinicia se cair)

```bash
sed -i 's#/home/ec2-user#/home/ubuntu#; s/User=ec2-user/User=ubuntu/' deploy/ec2/lumini-api.service
sudo cp deploy/ec2/lumini-api.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now lumini-api
curl -s localhost:3000/saude
# logs: journalctl -u lumini-api -f
```

## 6. Painel web + nginx

```bash
VITE_API_URL=/api npm run build -w @lumini/web
sudo mkdir -p /var/www/lumini && sudo cp -r apps/web/dist/* /var/www/lumini/
sed 's#/usr/share/nginx/lumini#/var/www/lumini#' deploy/ec2/nginx-lumini.conf | sudo tee /etc/nginx/sites-available/lumini >/dev/null
sudo ln -sf /etc/nginx/sites-available/lumini /etc/nginx/sites-enabled/lumini
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Teste de fora: painel em `http://ELASTIC_IP/` (`gestora@solarvale.com.br` / `lumini123`) e API em
`http://ELASTIC_IP/api/saude`.

## 7. HTTPS (SCRUM-100)

A API recusa `http://` quando `EXIGIR_HTTPS=sim`, e um build de produção do app só aceita `https://`.

**Com domínio** (um subdomínio grátis do [DuckDNS](https://www.duckdns.org) serve), apontado para o Elastic IP:
```bash
sudo sed -i 's/server_name _;/server_name SEU_DOMINIO;/' /etc/nginx/sites-available/lumini
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d SEU_DOMINIO --redirect -m SEU_EMAIL --agree-tos -n
sed -i 's/^EXIGIR_HTTPS=.*/EXIGIR_HTTPS=sim/' apps/api/.env && sudo systemctl restart lumini-api
```
O Certbot renova o certificado sozinho. Teste: `https://SEU_DOMINIO/api/saude`.

**Sem domínio** (apresentação só com IP): deixe `EXIGIR_HTTPS=nao` e use o app em **build de
desenvolvimento**, que aceita `http://`.

## 8. Apontar o app para a nuvem

No PC, em `apps/mobile/.env.local`:
```
EXPO_PUBLIC_API_URL=https://SEU_DOMINIO/api      # ou http://ELASTIC_IP/api sem domínio
```
e rode `npx expo start --clear`. Login no app: `carlos@lumini.com` / `lumini123`.

## Atualizar depois

```bash
cd ~/lumini && git pull && npm ci -w @lumini/api -w @lumini/web --no-audit --no-fund
sudo systemctl restart lumini-api
VITE_API_URL=/api npm run build -w @lumini/web && sudo cp -r apps/web/dist/* /var/www/lumini/
```

## Amazon Linux 2023 em vez de Ubuntu

- Usuário `ec2-user` (não precisa do `sed` do passo 5).
- Instalação: `curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -` e
  `sudo dnf install -y nodejs git nginx postgresql15 unzip`.
- nginx: copie para `/etc/nginx/conf.d/lumini.conf`, use `/usr/share/nginx/lumini` como pasta do painel e tire o
  site padrão da porta 80:
  `sudo sed -i 's/listen       80;/listen       8080;/; s/listen       \[::\]:80;/listen       [::]:8080;/' /etc/nginx/nginx.conf`.
- `DB_SSL_CA=/home/ec2-user/lumini/deploy/supabase/prod-ca-2021.crt`.
- Certbot: `sudo dnf install -y certbot python3-certbot-nginx`.

## Observações

- A API usa **uma conexão** com o banco, com as consultas em sequência. Basta para a apresentação e para a escala
  do projeto. Para muitos acessos simultâneos, o próximo passo é um pool de conexões.
- Teste de carga contra a nuvem: `API_URL=https://SEU_DOMINIO/api npm run carga -w @lumini/api` (no PC).
