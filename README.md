# AgentOS

AgentOS is a multi-agent operations dashboard for creating AI agents, running workflows, reviewing tasks, and monitoring organization activity.

## Features

- JWT-based registration and login
- Organization-scoped dashboards and data
- Agent configuration and enable/disable controls
- Workflow creation and execution
- AI task creation, retry, and structured result display
- Approval-required task handling
- Admin dashboard, analytics, knowledge, conversations, notifications, and audit areas
- OpenAI and local Ollama provider support
- Swagger/OpenAPI documentation

## Tech stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS
- Backend: Django 6, Django REST Framework, Simple JWT
- Database: SQLite for local development; PostgreSQL with pgvector for Docker
- Async: Celery and Redis
- AI: OpenAI API or Ollama

## Project structure

```text
Agent-OS/
├── backend/          Django REST API and Celery worker
├── frontend/         React and TypeScript dashboard
├── docker-compose.yml
└── .env.example
```

## Local development

### Prerequisites

- Python 3.12 or newer
- Node.js 20 or newer
- npm

### 1. Configure environment variables

From the project root:

```powershell
Copy-Item .env.example .env
```

For SQLite development, leave `DB_ENGINE` set to `django.db.backends.sqlite3` or remove the database settings. Set `DJANGO_ALLOWED_HOSTS` as needed for the host URL.

To use OpenAI:

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=your-api-key
OPENAI_MODEL=gpt-4o-mini
```

To use a local Ollama instance:

```dotenv
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:1.5b
```

Never commit `.env` or expose an API key in frontend code.

### 2. Start the backend

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

The API is available at `http://127.0.0.1:8000`. Swagger documentation is available at `http://127.0.0.1:8000/api/v1/docs/`.

### 3. Start the frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

## Docker

Update the secrets and database settings in `.env`, then run:

```powershell
docker compose up --build
```

Docker endpoints:

- Frontend: `http://127.0.0.1:5173`
- Backend: `http://127.0.0.1:8000`
- Swagger: `http://127.0.0.1:8000/api/v1/docs/`
- PostgreSQL: `127.0.0.1:5432`
- Redis: `127.0.0.1:6379`

PostgreSQL data is persisted in the `postgres_data` Docker volume.

## AI behavior

Task execution requests structured JSON from the configured provider and validates the response before saving it. Provider failures are reported and tasks remain failed instead of receiving fabricated results.

The Settings page displays the active provider and model status without revealing provider credentials.

## Useful commands

```powershell
# Frontend
cd frontend
npm run dev
npm run build
npm run lint

# Backend
cd backend
python manage.py migrate
python manage.py createsuperuser
python manage.py test
python manage.py runserver
```

## Development status

AgentOS is an actively developed application. Production deployment, durable document ingestion/RAG, team invitations, real-time WebSocket progress, and external integrations still require additional implementation and credentials.
