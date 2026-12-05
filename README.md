# TypeMaster

TypeMaster is a responsive typing practice platform built with React and TypeScript.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## MongoDB Atlas

The app uses a server-side Express API for MongoDB Atlas. Browser code must never contain the Atlas URI or database credentials.

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` and the JWT secrets.
3. Set `MONGODB_DATABASE=typemaster`.
4. Start both servers:

```bash
npm run dev:all
```