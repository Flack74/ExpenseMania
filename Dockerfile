FROM node:22-alpine AS frontend
WORKDIR /app
COPY expensemania-frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY expensemania-frontend/ ./
ENV VITE_EXPERIMENTAL_RECEIPT_IMPORT=false
RUN npm run build
FROM golang:1.27-alpine AS backend
WORKDIR /src
COPY expensemania-backend/go.mod expensemania-backend/go.sum ./
RUN go mod download
COPY expensemania-backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/expensemania-api ./cmd/api
FROM alpine:3.23
RUN apk add --no-cache ca-certificates tzdata wget && addgroup -S -g 10001 expensemania && adduser -S -D -H -u 10001 -G expensemania expensemania
WORKDIR /app
COPY --from=backend --chown=expensemania:expensemania /out/expensemania-api /app/expensemania-api
COPY --from=frontend --chown=expensemania:expensemania /app/dist/ /app/frontend/
ENV FRONTEND_DIR=/app/frontend PORT=8080
USER expensemania
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD wget -qO- http://127.0.0.1:${PORT:-8080}/api/v1/health || exit 1
CMD ["/app/expensemania-api"]
