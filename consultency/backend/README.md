# Consultancy Backend API

A production-grade NestJS application structure.

## 🏗️ Project Structure

```text
src/
├── common/             # Shared utilities across modules
│   ├── constants/      # Global constants
│   ├── decorators/     # Custom decorators
│   ├── dto/           # Global Data Transfer Objects
│   ├── filters/        # Global exception filters
│   ├── guards/         # Global guards
│   ├── interceptors/   # Global interceptors
│   ├── interfaces/     # Global interfaces
│   └── pipes/          # Global validation pipes
├── config/             # Configuration modules/files
├── modules/            # Feature-based modules
│   └── health/         # Example health check module
├── shared/             # Modules shared across features
│   ├── database/       # Database connection logic
│   └── logger/         # Custom logger implementation
├── app.module.ts       # Root module
└── main.ts             # Entry point
```

## 🚀 Features

- **TypeScript**: Full type safety.
- **Environment Config**: Managed via `@nestjs/config`.
- **Validation**: Global `ValidationPipe` with `class-validator`.
- **Security**: `helmet` and `cors` enabled.
- **Documentation**: Swagger UI at `/docs`.
- **Database**: Drizzle ORM with PostgreSQL.
- **Exception Handling**: Global exception filter for consistent error responses.
- **Docker Ready**: Multi-stage `Dockerfile` and `docker-compose` setup.

## 🗄️ Database Management

We use Drizzle ORM for database management.

### Migration Commands

```bash
# Generate migrations based on schema changes
npm run db:generate

# Push changes directly to the database (best for dev)
npm run db:push

# Run migrations
npm run db:migrate

# Open Drizzle Studio to explore data
npm run db:studio
```

## 🛠️ Getting Started

### Prerequisites

- Node.js (v20+)
- Docker (optional)

### Installation

```bash
npm install
```

### Running the application

```bash
# development
npm run start

# watch mode
npm run start:dev

# production mode
npm run start:prod
```

### Using Docker

```bash
docker-compose up
```

## 📚 API Documentation

Once the application is running, you can access the Swagger documentation at:
`http://localhost:3000/docs`

## 🧪 Testing

```bash
# unit tests
npm run test

# e2e tests
npm run test:e2e

# test coverage
npm run test:cov
```
