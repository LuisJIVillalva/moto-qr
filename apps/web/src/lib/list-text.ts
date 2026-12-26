/** Marca interna para una coma decimal mientras se separan los ítems. */
const DECIMAL_COMMA = '\u0000';

/**
 * Separa una lista escrita con comas o saltos de línea. Una coma entre dígitos es decimal
 * ("0,5 mg") y no separa: cortarla cambiaría la dosis de un medicamento.
 */
export const parseListText = (raw: string): string[] =>
  raw
    .replace(/(\d),(?=\d)/g, `$1${DECIMAL_COMMA}`)
    .split(/[,\n]+/)
    .map((item) => item.replaceAll(DECIMAL_COMMA, ',').trim())
    .filter((item) => item.length > 0);
