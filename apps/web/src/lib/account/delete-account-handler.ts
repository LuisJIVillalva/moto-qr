export interface DeleteAccountDeps {
  /** Id del usuario de la sesión actual, o null si no hay sesión. */
  getUserId: () => Promise<string | null>;
  /** Cada paso lanza una excepción si falla. */
  deletePhoto: (userId: string) => Promise<void>;
  revokeCard: () => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
}

const respond = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    },
  });

/**
 * DELETE /api/mi-ficha: borra la foto, revoca y desvincula los QRs y elimina la cuenta.
 * Si un paso falla no sigue ni informa éxito; repetir el pedido es seguro.
 */
export const handleDeleteAccount = async (deps: DeleteAccountDeps): Promise<Response> => {
  try {
    const userId = await deps.getUserId();
    if (userId === null) return respond(401, { error: 'unauthorized' });
    await deps.deletePhoto(userId);
    await deps.revokeCard();
    await deps.deleteUser(userId);
    return respond(200, { deleted: true });
  } catch {
    return respond(500, { error: 'internal_error' });
  }
};
