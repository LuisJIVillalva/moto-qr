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

# Un 404 solo no alcanza: un proyecto o un despliegue inexistente también responde 404
# (de Supabase o de Vercel). El 404 genérico de MotoQR, el de la función y el de la web,
# es el único que además trae `X-Robots-Tag: noindex`.
check() {
  local name="$1" url="$2" expected="$3"
  local headers code
  headers=$(curl -s -o /dev/null -D - --max-time 30 --retry 3 --retry-delay 10 \
    --retry-all-errors "$url" || true)
  code=$(printf '%s\n' "$headers" | awk 'toupper($1) ~ /^HTTP/ { c = $2 } END { print c }')
  if [[ "$code" != "$expected" ]]; then
    echo "✗ ${name}: respondió ${code:-sin respuesta}, se esperaba ${expected} (${url})"
    return 1
  fi
  if ! printf '%s\n' "$headers" | grep -qi '^x-robots-tag:.*noindex'; then
    echo "✗ ${name}: el ${code} no es el de MotoQR (falta X-Robots-Tag: noindex); ¿URL equivocada? (${url})"
    return 1
  fi
  echo "✓ ${name}: ${code}"
}

status=0
check "Edge Function card (base de datos)" "${FUNCTIONS_URL%/}/card/${PROBE_ID}" 404 || status=1
check "Ficha web" "${CARD_BASE_URL%/}/e/${PROBE_ID}" 404 || status=1
exit "$status"
