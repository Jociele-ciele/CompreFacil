# CompreFácil - Microservices Example

CompreFácil — como rodar a aplicação (instruções rápidas)

- `payment-service` - serviço de pagamentos (REST + AMQP)
- `notification-service` - serviço de notificações (AMQP consumer)

Requisitos

- Docker e Docker Compose instalados

Passos rápidos (use o Command Prompt - CMD)

1) Abra o CMD e vá para a pasta do projeto:

```cmd
cd /d C:\Users\win10\Desktop\compreFacil
```

2) (Opcional, começa limpo) Remover containers e volumes:

```cmd
docker compose down -v
```

3) Subir os serviços em background (detached):

```cmd
docker compose up --build -d
```

4) Verificar status dos containers:

```cmd
docker compose ps
```

Testar o fluxo (criar e confirmar transação)

- Criar transação (POST /payments):

```cmd
curl -s -X POST http://localhost:3000/payments -H "Content-Type: application/json" -d "{\"amount\":100,\"userId\":\"user-1\"}"
```

- Confirmar transação (substitua <ID> pelo id retornado):

```cmd
curl -s -X POST http://localhost:3000/payments/<ID>/confirm
```

Logs e debug

- Ver logs do notification-service (últimas 200 linhas):

```cmd
docker compose logs --tail=200 notification-service
```

- Seguir logs em tempo real:

```cmd
docker compose logs -f payment-service --tail=50
docker compose logs -f notification-service --tail=50
```

- Ver transações no Postgres:

```cmd
docker compose exec db psql -U postgres -d payments -c "select id, user_id, amount, status, created_at from transactions order by id desc limit 10;"
```

RabbitMQ Management UI

- URL: http://localhost:15672  (usuário: guest / senha: guest)
- Use a UI para inspecionar exchanges, queues e mensagens.

Configurações úteis

- `payment-service/.env`:
  - `PORT` (ex.: 3000)
  - `DATABASE_URL` (ex.: postgres://postgres:postgres@db:5432/payments)
  - `RABBITMQ_URL` (ex.: amqp://rabbitmq)
  - `AUTO_CONFIRM_SECONDS` (se >0, confirma automaticamente após X segundos)

- `notification-service/.env`:
  - `RABBITMQ_URL` (ex.: amqp://rabbitmq)

Problemas comuns

- Erro `precondition_failed` no RabbitMQ: significa que o exchange `payments` foi declarado antes com argumentos diferentes (durable true/false). Solução rápida para dev:
  - `docker compose down -v` e subir novamente para limpar volumes; ou
  - abrir Management UI → Exchanges → deletar `payments` e reiniciar os serviços.

Parar a aplicação

```cmd
docker compose down
```

Se precisar, eu te guio passo a passo enquanto você executa cada comando no CMD. 
ou, se sua instalação usa `docker-compose`:
```powershell
docker-compose up --build
```

## Testando o fluxo
1. Criar transação (gera evento `payment.requested` e salva como `pending`):
```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/payments -Body (@{ amount = 100; userId = 'user-1' } | ConvertTo-Json) -ContentType 'application/json'
```
2. O `notification-service` irá logar que recebeu `payment.requested`.
3. Confirmar a transação (ou esperar se `AUTO_CONFIRM_SECONDS` estiver configurado):
```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/payments/<ID>/confirm
```
4. O `notification-service` irá logar que recebeu `payment.confirmed`.

## Configurações
- `payment-service/.env`:
  - `PORT` - porta do serviço
  - `DATABASE_URL` - string de conexão com Postgres
    (ex: postgres://postgres:postgres@db:5432/payments). Note que o mapeamento de porta no host foi alterado para 5433:5432 se houver conflito local.
  - `RABBITMQ_URL` - URL do RabbitMQ
  - `AUTO_CONFIRM_SECONDS` - se >0, confirma automaticamente após X segundos

- `notification-service/.env`:
  - `RABBITMQ_URL` - URL do RabbitMQ

## Migrações
Ao iniciar, `payment-service` executa a migration `payment-service/migrations/create_transactions.sql`.


