export async function render(main) {
  main.innerHTML = `
    <section class="page state">
      <h1>Página não encontrada</h1>
      <p class="muted">O endereço acessado não existe.</p>
      <a class="btn" href="#/">Voltar ao início</a>
    </section>`;
}
