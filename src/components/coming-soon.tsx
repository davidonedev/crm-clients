import { PageHeader } from '@/components/page-header';

export function ComingSoon({
  title,
  description,
  step,
}: {
  title: string;
  description: string;
  step: string;
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="border-border bg-surface rounded-xl border border-dashed px-6 py-16 text-center">
        <p className="text-sm font-medium">Esta tela chega na {step} do plano.</p>
        <p className="text-muted-foreground mx-auto mt-1 max-w-[50ch] text-sm">
          Por enquanto, veja os leads de exemplo em Leads e os follow-ups em Hoje.
        </p>
      </div>
    </>
  );
}
