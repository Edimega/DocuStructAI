FROM node:22-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json* ./
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/storage/package.json packages/storage/package.json
COPY packages/ai/package.json packages/ai/package.json
COPY packages/evals/package.json packages/evals/package.json
RUN npm install

FROM deps AS build
COPY . .
RUN npm run build --workspace @docustruct/web

FROM deps AS runtime
COPY . .
COPY --from=build /app/apps/web/.next apps/web/.next
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "--workspace", "@docustruct/web", "run", "start"]
