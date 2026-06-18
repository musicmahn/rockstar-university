FROM node:20-bookworm-slim

# System dependencies: Python 3.11, ffmpeg (required by demucs/torchaudio)
RUN apt-get update && apt-get install -y \
    python3.11 \
    python3.11-venv \
    python3-pip \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Make python3 point to 3.11
RUN ln -sf /usr/bin/python3.11 /usr/bin/python3

# Install yt-dlp
RUN pip3 install --break-system-packages yt-dlp

# Install CPU-only PyTorch + demucs (keeps image from needing GPU)
RUN pip3 install --break-system-packages \
    torch torchaudio --index-url https://download.pytorch.org/whl/cpu
RUN pip3 install --break-system-packages demucs

# Install pnpm
RUN npm install -g pnpm@9.12.0

WORKDIR /app

COPY package.json pnpm-lock.yaml .npmrc* ./
RUN pnpm install --frozen-lockfile

COPY . .

# Build the server bundle
RUN pnpm build

# Build the Expo web static bundle
RUN npx expo export --platform web --output-dir dist/web

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000

CMD ["node", "dist/index.js"]
