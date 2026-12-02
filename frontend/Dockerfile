FROM node:22-alpine
WORKDIR /app

# pnpm se activa con Corepack (incluido en Node) en la versión fijada en package.json.
RUN corepack enable && corepack prepare pnpm@10.12.1 --activate

COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

COPY . .
CMD ["pnpm", "run", "dev"]
