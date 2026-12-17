export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const WINDOWS_INSTALLER_PS1 = `# SAARA AI - 100% Free Universal Business Assistant (Windows Installer)
# Contact: 872203366/55/77 | Tagline: Your Intelligent Business Partner
# License: Free Local-First Deployment (No Paid API Keys Required)

Write-Host "=== SAARA AI Local Desktop Setup (100% Free) ===" -ForegroundColor Cyan

# 1. Install Ollama (Free Local AI Engine) via winget if missing
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
    Write-Host "Installing Ollama local LLM engine..."
    winget install --id Ollama.Ollama -e --accept-package-agreements --accept-source-agreements
} else {
    Write-Host "Ollama already installed." -ForegroundColor Green
}

# 2. Pull free open-weight business model (Llama 3.2 3B - zero API cost)
Write-Host "Downloading free open-weight model (llama3.2:3b)..."
ollama pull llama3.2:3b

# 3. Verify Node.js for SAARA AI local workspace
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Installing Node.js LTS..."
    winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
}

Write-Host "Installing SAARA AI local dependencies..."
npm install
Write-Host "Setup complete! Run 'npm run dev' and open http://localhost:3000" -ForegroundColor Green
`;

export const UNIX_INSTALLER_SH = `#!/usr/bin/env bash
# SAARA AI - 100% Free Universal Business Assistant (macOS / Linux Installer)
# Contact: 872203366/55/77 | Tagline: Your Intelligent Business Partner

set -e
echo "=== SAARA AI Local Desktop Setup (100% Free) ==="

if ! command -v ollama >/dev/null 2>&1; then
  echo "Installing Ollama local AI runtime..."
  curl -fsSL https://ollama.com/install.sh | sh
else
  echo "Ollama already installed."
fi

echo "Pulling free open-weight model (llama3.2:3b)..."
ollama pull llama3.2:3b

echo "Installing Node dependencies..."
npm install

echo "Ready! Start SAARA AI locally with: npm run dev"
echo "Open http://localhost:3000 in your browser."
`;

export const DOCKER_COMPOSE_YAML = `# SAARA AI + Ollama 100% Free Self-Hosted Stack
services:
  ollama:
    image: ollama/ollama:latest
    container_name: saara-ollama
    ports:
      - "11434:11434"
    volumes:
      - ollama_models:/root/.ollama
    restart: unless-stopped

  saara-ai:
    build: .
    container_name: saara-ai-app
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
    volumes:
      - ./data:/app/data
    depends_on:
      - ollama
    restart: unless-stopped

volumes:
  ollama_models:
`;
