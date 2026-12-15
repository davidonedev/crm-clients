/** Erro com mensagem pronta para mostrar ao usuário (em português). */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserError';
  }
}

export function messageOf(error: unknown): string {
  return error instanceof UserError ? error.message : 'Algo deu errado. Tente novamente.';
}
