#!/bin/bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

echo "=== Installation de QCM Trainer (macOS) ==="

if ! command -v node >/dev/null 2>&1; then
  echo "Erreur : Node.js est requis mais introuvable."
  echo "Installez Node.js LTS depuis https://nodejs.org puis relancez ./install.sh"
  exit 1
fi

echo "Node.js détecté : $(node -v)"
echo "1/3 Installation des dépendances..."
npm install

echo "2/3 Compilation de l'application..."
npm run build

echo "3/3 Génération de l'application macOS (QCM Trainer.app)..."
node scripts/build-launchers.mjs
xattr -cr "QCM Trainer.app" 2>/dev/null || true

echo ""
echo "Installation terminée !"
echo "Double-cliquez sur « QCM Trainer.app » (ou glissez-la dans le Dock ou /Applications)."
