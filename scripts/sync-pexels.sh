#!/bin/bash
set -euo pipefail

# Refreshes the Photos section snapshot (profile stats + latest featured photos) from Pexels.
OUTPUT_FILE="src/assets/data/pexels.json"

cd scripts/rolling-images
npm install
npm run build
npx playwright install chromium
node dist/pexels.js "../../$OUTPUT_FILE"
