const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** +5511987654321 → (11) 98765-4321. Devolve o texto original se não reconhecer. */
export function formatPhone(e164: string): string {
  const match = e164.match(/^\+55(\d{2})(\d{4,5})(\d{4})$/);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : e164;
}

/** Data absoluta (dd/mm/aaaa). Evita "há 340 dias" em datas antigas. */
export function formatDate(date: Date | null | undefined): string {
  return date ? dateFormatter.format(date) : '—';
}

/** Link do WhatsApp para um número E.164, com texto opcional. */
export function whatsappUrl(e164: string, text?: string): string {
  const base = `https://wa.me/${e164.replace(/\D/g, '')}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
