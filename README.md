# AgentOS

**AgentOS** is a multi-agent operations dashboard designed to create and manage AI agents, execute workflows, review AI-powered tasks, and monitor organization activity from a centralized platform.

## Features

- JWT-based user registration and authentication
- Organization-scoped dashboards and data management
- AI agent creation, configuration, and enable/disable controls
- Workflow creation and execution
- AI task creation, retry, and structured result display
- Human approval workflow for tasks requiring review
- Admin dashboard and analytics
- Knowledge management and conversations
- Notifications and audit activity tracking
- OpenAI API and local Ollama provider support
- Swagger/OpenAPI API documentation

## Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Python, Django 6, Django REST Framework |
| Authentication | JWT, Simple JWT |
| Database | SQLite, PostgreSQL, pgvector |
| Async Processing | Celery, Redis |
| AI Integration | OpenAI API, Ollama |
| API Documentation | Swagger / OpenAPI |
| Containerization | Docker, Docker Compose |

## Project Structure

```text
Agent-OS/
├── backend/
│   ├── Django REST API
│   └── Celery worker
├── frontend/
│   └── React + TypeScript dashboard
├── docker-compose.yml
├── .env.example
└── README.md
```

## Getting Started

### Prerequisites

Make sure you have installed:

- Python 3.12 or newer
- Node.js 20 or newer
- npm
- Git
- Docker (optional)

### 1. Clone the Repository

```bash
git clone https://github.com/sanket2407kadam/AgentOS.git
cd AgentOS
```

### 2. Configure Environment Variables

Create your local environment file from the example:

```powershell
Copy-Item .env.example .env
```

For SQLite development, keep `DB_ENGINE` configured as `django.db.backends.sqlite3` or remove the database settings if your configuration supports the defaults.

Configure the AI provider according to your preference.

**Option A: OpenAI**

```env
AI_PROVIDER=openai
OPENAI_API_KEY=your-api-key
OPENAI_MODEL=gpt-4o-mini
```

**Option B: Ollama (Local AI)**

```env
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:1.5b
```

**Security:** Never commit your `.env` file or expose API keys in frontend code.

### 3. Run the Backend

Open a terminal in the project root:

```powershell
cd backend

py -m venv .venv

.\.venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt

python manage.py migrate

python manage.py runserver
```

Backend API:

`http://127.0.0.1:8000`

Swagger Documentation:

`http://127.0.0.1:8000/api/v1/docs/`

### 4. Run the Frontend

Open a second terminal:

```powershell
cd frontend

npm install

npm run dev
```

Frontend:

`http://127.0.0.1:5173`

## Docker Setup

Make sure Docker Desktop is running and your `.env` file is configured.

Run:

```bash
docker compose up --build
```

### Docker Services

| Service | Endpoint |
|---|---|
| Frontend | http://127.0.0.1:5173 |
| Backend | http://127.0.0.1:8000 |
| Swagger | http://127.0.0.1:8000/api/v1/docs/ |
| PostgreSQL | 127.0.0.1:5432 |
| Redis | 127.0.0.1:6379 |

PostgreSQL data is persisted using the `postgres_data` Docker volume.

## AI Task Execution

AgentOS supports AI-powered task execution through OpenAI or a locally running Ollama instance.

- Requests structured JSON responses from the configured AI provider.
- Validates AI responses before saving task results.
- Supports retrying failed tasks.
- Reports provider failures instead of generating fabricated results.
- Supports human approval for tasks that explicitly require review.
- Displays provider and model configuration status without exposing credentials.

## Useful Commands

**Frontend**

```bash
cd frontend
npm install
npm run dev
npm run build
npm run lint
```

**Backend**

```bash
cd backend
python manage.py migrate
python manage.py createsuperuser
python manage.py test
python manage.py runserver
```

## Development Status

AgentOS is an actively developed application.

The following areas may require additional implementation before production use:

- Production deployment and infrastructure
- Durable document ingestion and Retrieval-Augmented Generation (RAG)
- Team invitations and collaboration
- Real-time WebSocket progress updates
- Additional external service integrations

## Author

**Sanket Kadam**

- GitHub: https://github.com/sanket2407kadam
- LinkedIn: https://www.linkedin.com/in/sanket-kadam2004/

---

*Built with React, Django, PostgreSQL, and AI-powered automation.*
