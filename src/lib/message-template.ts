export interface TemplateVariables {
  nome: string;
  cidade: string | null;
  categoria: string | null;
}

/** Preenche {nome}, {cidade} e {categoria}. Variáveis desconhecidas ficam como estão; vazias viram "". */
export function renderTemplate(body: string, variables: TemplateVariables): string {
  return body.replace(
    /\{(nome|cidade|categoria)\}/g,
    (_, key: keyof TemplateVariables) => variables[key] ?? '',
  );
}
