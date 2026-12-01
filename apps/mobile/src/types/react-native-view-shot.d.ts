/**
 * react-native-view-shot publica su código TypeScript sin compilar, que no pasa nuestro
 * typecheck estricto (verbatimModuleSyntax, exactOptionalPropertyTypes). tsconfig.json
 * apunta el módulo a esta declaración con solo lo que usa la app.
 */
import type { Component, RefObject } from 'react';

export interface CaptureOptions {
  format?: 'png' | 'jpg' | 'webm' | 'raw';
  quality?: number;
  result?: 'tmpfile' | 'base64' | 'data-uri' | 'zip-base64';
  width?: number;
  height?: number;
}

export function captureRef(
  view: number | Component | RefObject<unknown> | object,
  options?: CaptureOptions,
): Promise<string>;
