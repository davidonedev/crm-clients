import { MessageCircle, Phone } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { whatsappUrl } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Abre o WhatsApp ou o discador. Um contato por vez, sem envio em massa. */
export function LeadActions({ phone, name }: { phone: string | undefined; name: string }) {
  if (!phone) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex gap-1.5">
      <a
        href={whatsappUrl(phone)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Abrir WhatsApp de ${name}`}
        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
      >
        <MessageCircle className="size-4" aria-hidden />
        WhatsApp
      </a>
      <a
        href={`tel:${phone}`}
        aria-label={`Ligar para ${name}`}
        className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'px-2')}
      >
        <Phone className="size-4" aria-hidden />
      </a>
    </div>
  );
}
