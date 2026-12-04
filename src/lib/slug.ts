/** nome-de-arquivo.png → "nome-de-arquivo" com só letras, números e hífen */
export function slug(nome: string) {
  return (
    nome
      .replace(/\.[a-z0-9]+$/i, '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'arquivo'
  );
}
