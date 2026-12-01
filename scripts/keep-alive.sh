#!/usr/bin/env bash
# Mantiene vivo el proyecto de Supabase Free (se pausa tras 7 días sin actividad) y
# verifica la cadena completa. Lo corre .github/workflows/keep-alive.yml todos los días.
#
# Uso: FUNCTIONS_URL=https://<ref>.supabase.co/functions/v1 \
#      CARD_BASE_URL=https://<proyecto>.vercel.app scripts/keep-alive.sh
set -euo pipefail

: "${FUNCTIONS_URL:?Falta FUNCTIONS_URL (URL base de las Edge Functions)}"
: "${CARD_BASE_URL:?Falta CARD_BASE_URL (URL base de la ficha web)}"

# Id con formato válido que no existe: la función consulta la base (rate limiting y
# búsqueda de la ficha) y responde el 404 genérico. Eso cuenta como actividad.
PROBE_ID="KeepAliveKeepAliveKeep"

check() {
  local name="$1" url="$2" expected="$3"
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 --retry 3 --retry-delay 10 \
    --retry-all-errors "$url" || true)
  if [[ "$code" != "$expected" ]]; then
    echo "✗ ${name}: respondió ${code:-sin respuesta}, se esperaba ${expected} (${url})"
    return 1
  fi
  echo "✓ ${name}: ${code}"
}

status=0
check "Edge Function card (base de datos)" "${FUNCTIONS_URL%/}/card/${PROBE_ID}" 404 || status=1
check "Ficha web" "${CARD_BASE_URL%/}/e/${PROBE_ID}" 404 || status=1
exit "$status"
