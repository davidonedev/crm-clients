/**
 * Contrato da Fase 2 (IA). Nada neste MVP chama um modelo: a interface existe para que a
 * implementação futura entre sem mexer nas telas. Toda saída é sugestão, e o envio é sempre manual.
 */
export interface LeadContext {
  name: string;
  city: string | null;
  category: string | null;
  hasWebsite: boolean;
  rating: number | null;
  reviewsCount: number | null;
}

export interface AiService {
  /** Rascunho de primeira mensagem para o lead; quem decide enviar é o usuário. */
  suggestFirstMessage(lead: LeadContext): Promise<string>;
  /** Resumo curto de uma conversa registrada nas observações. */
  summarizeNotes(notes: string[]): Promise<string>;
}
