# Study Sprint Tracker

A full-stack MERN application that helps students organize study sessions, plan learning sprints, monitor productivity, and stay consistent with their study goals.

**Live Demo:** https://giri-study-sprint-tracker.netlify.app  
**GitHub Repository:** https://github.com/Girija-Mishra/study-sprint-tracker

## Features

- User registration, login, and authentication.
- Personal study session tracking.
- Study sprint planning and workspace.
- Dashboard for tracking study progress.
- Productivity analytics and weekly summaries.
- Study goals and roadmap management.
- Calendar view for organizing study activities.
- Pomodoro and focus timer functionality.
- Achievements and productivity tracking.
- Friends, notifications, and study groups.

## Tech Stack

### Frontend
- React 19
- Vite
- JavaScript
- CSS

### Backend
- Node.js
- Express.js 5
- MongoDB
- Mongoose
- JSON Web Tokens (JWT)
- bcryptjs
- cookie-parser

### Deployment
- Netlify (frontend)
- Render (backend)
- MongoDB Atlas (database)

## Architecture

The project follows a frontend-backend architecture.

```text
study-sprint-tracker/
|
|-- client/
|   |-- src/
|       |-- components/
|       |-- context/
|       |-- services/
|       |-- App.jsx
|       |-- main.jsx
|
|-- server/
|   |-- src/
|       |-- config/
|       |-- controllers/
|       |-- middleware/
|       |-- models/
|       |-- routes/
|       |-- scripts/
|       |-- services/
|       |-- app.js
|       |-- server.js
|
|-- netlify.toml
|-- README.md
```

The React frontend communicates with the Express REST API. The backend handles authentication, application logic, and database operations through Mongoose models. MongoDB stores application data.

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB database (local MongoDB or MongoDB Atlas)
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Girija-Mishra/study-sprint-tracker.git
cd study-sprint-tracker
```

### 2. Install backend dependencies

```bash
cd server
npm install
```

### 3. Configure backend environment

Create a `.env` file inside the `server` directory.

Add the following variables:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_random_secret
CLIENT_ORIGIN=http://localhost:5173
```

Use your own MongoDB connection string and a secure JWT secret. Do not commit `.env` files or expose credentials.

### 4. Start the backend

From the `server` directory:

```bash
npm run dev
```

The backend runs on port 5000 by default.

### 5. Install frontend dependencies

Open another terminal:

```bash
cd client
npm install
```

Create a `.env` file inside the `client` directory:

```env
VITE_API_URL=http://localhost:5000/api
```

### 6. Start the frontend

From the `client` directory:

```bash
npm run dev
```

Open the local URL displayed by Vite, usually:

http://localhost:5173

## Testing and Build

Run the available test scripts:

Backend:
```bash
cd server
npm test
```

Frontend:
```bash
cd client
npm test
```

Build the frontend for production:

```bash
cd client
npm run build
```

The frontend also provides:

```bash
npm run lint
npm run preview
```

The test scripts use Node.js's built-in test runner. Actual test coverage depends on the test files included in the repository.

## Deployment

The application is deployed using:

- Frontend: Netlify
- Backend: Render
- Database: MongoDB Atlas

The Netlify configuration proxies `/api/*` requests to the deployed backend. This allows the frontend and API to communicate through the same origin and supports cookie-based authentication.

Live application: https://giri-study-sprint-tracker.netlify.app

## Screenshots

Screenshots of the running application can be added here.

Suggested screenshots:
- Login and registration
- Main dashboard
- Study sessions
- Sprint workspace
- Productivity analytics

## AI-Assisted Development – Code0

Code0 was used as the AI development assistant during implementation and review. Its suggestions were checked against the project source code and existing tests before being accepted.

| Development activity | Code0 assistance | Independent verification and outcome |
|---|---|---|
| API client review | Reviewed `client/src/services/apiClient.js` and identified potential issues involving network failures, response parsing, API configuration, and request handling. | Inspected the implementation and verified the relevant findings against the source code. |
| API network error handling | Helped implement error handling around `fetch()` in `apiRequest()`, converting network failures into the existing `ApiError` class with status `0` and `details: null`. | Verified the final code, ran `npm test --prefix client` (16 tests passed), and ran `git diff --check`. Committed as `50ab439`. |
| Backend session workflow review | Reviewed session routes, controller validation, Mongoose model constraints, ownership checks, and error handling. | Independently inspected the relevant files and existing ownership tests. Identified opportunities to improve empty-update validation, date validation, and input limits. No backend files or database records were modified. |

Code0 suggestions were reviewed rather than accepted blindly. Implementation changes were checked against the existing application code and test results.

## Limitations

- The application requires a valid MongoDB connection.
- Authentication and API operations depend on backend availability.
- Some features may require additional testing across different user accounts and workflows.

## Author

Girija Kumari Mishra

B.Tech – Computer Science and Engineering
