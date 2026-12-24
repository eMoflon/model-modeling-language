FROM node:22.12.0-bookworm AS build

WORKDIR /workspace

COPY package.json package-lock.json ./
COPY packages/mml-langium/package.json packages/mml-langium/package.json
COPY packages/mml-sprotty/package.json packages/mml-sprotty/package.json
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

FROM scratch AS artifact
COPY --from=build /workspace/*.vsix /
