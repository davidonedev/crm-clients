'use client';

import { Check, Copy, MessageCircle, Phone } from 'lucide-react';
import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { formatPhone, whatsappUrl } from '@/lib/format';
import { renderTemplate } from '@/lib/message-template';
import { cn } from '@/lib/utils';

interface Props {
  phone: string | null;
  blocked: boolean;
  variables: { nome: string; cidade: string | null; categoria: string | null };
  templates: { id: string; name: string; body: string }[];
}

/** Abre o WhatsApp com a mensagem do modelo preenchida, liga ou copia o número. Um contato por vez. */
export function ContactActions({ phone, blocked, variables, templates }: Props) {
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? '');
  const [copied, setCopied] = useState(false);

  if (blocked) {
    return (
      <p className="text-sm text-red-600 dark:text-red-400">
        Contato bloqueado: este lead está como &ldquo;Não contatar&rdquo;.
      </p>
    );
  }
  if (!phone)
    return <p className="text-muted-foreground text-sm">Este lead não tem telefone cadastrado.</p>;

  const template = templates.find((item) => item.id === templateId);
  const text = template ? renderTemplate(template.body, variables) : undefined;

  async function copy() {
    if (!phone) return;
    await navigator.clipboard.writeText(formatPhone(phone));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="grid gap-3">
      {templates.length > 0 && (
        <div className="grid gap-1.5">
          <label htmlFor="template" className="text-muted-foreground text-xs font-medium">
            Mensagem
          </label>
          <Select id="template" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            <option value="">Sem mensagem pronta</option>
            {templates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          {text && (
            <p className="bg-muted text-muted-foreground rounded-lg p-2.5 text-xs">{text}</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <a
          href={whatsappUrl(phone, text)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: 'primary' }))}
        >
          <MessageCircle className="size-4" aria-hidden />
          Abrir WhatsApp
        </a>
        <a href={`tel:${phone}`} className={cn(buttonVariants({ variant: 'outline' }))}>
          <Phone className="size-4" aria-hidden />
          Ligar
        </a>
        <Button variant="outline" onClick={copy} aria-live="polite">
          {copied ? (
            <Check className="size-4" aria-hidden />
          ) : (
            <Copy className="size-4" aria-hidden />
          )}
          {copied ? 'Copiado' : 'Copiar'}
        </Button>
      </div>
    </div>
  );
}
