# AgentOS Frontend

The React and TypeScript dashboard for AgentOS.

## Development

From the project root:

```powershell
cd frontend
npm install
npm run dev
```

The development server runs at `http://127.0.0.1:5173` by default.

## Commands

```powershell
npm run dev      # Start the Vite development server
npm run build    # Create a production build
npm run lint     # Run Oxlint
npm run preview  # Preview the production build
```

The frontend expects the Django API at `http://127.0.0.1:8000/api/v1`. JWT values are obtained through the login endpoints and used for authenticated API requests.
