import { abrirModal, confirmarModal } from '../components/Modal';
import { h, mount } from '../core/dom';
import { brl } from '../core/format';
import { icon } from '../core/icons';
import { router } from '../core/router';
import { store } from '../core/store';
import { api } from '../services/api';
import type { Unidade } from '../services/types';

export async function PaginaUnidades(): Promise<HTMLElement> {
  let unidades: Unidade[] = [];
  let erroCarregamento = false;
  const predio = store.predio;

  try {
    unidades = await api.listarUnidades();
  } catch (err) {
    console.error('Erro ao listar unidades:', err);
    erroCarregamento = true;
  }

  const containerLista = h('div', { class: 'rows' });
  const valorCountUnidades = h(
    'div',
    { class: 'summary-strip__value mono' },
    String(unidades.length),
  );

  const renderLista = () => {
    valorCountUnidades.textContent = String(unidades.length);

    if (erroCarregamento) {
      mount(
        containerLista,
        h(
          'div',
          { class: 'empty' },
          icon('erro', 'empty__icon'),
          h('h3', { class: 'empty__title' }, 'Erro ao carregar unidades'),
          h('p', null, 'Não foi possível buscar a lista de unidades no momento.'),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn--sm',
              onClick: () => void router.reload(),
            },
            'Tentar novamente',
          ),
        ),
      );
      return;
    }

    if (unidades.length === 0) {
      mount(
        containerLista,
        h(
          'div',
          { class: 'empty' },
          h('p', null, 'Nenhuma unidade cadastrada. Adicione apartamentos ou setores ao lado.'),
        ),
      );
      return;
    }

    const rows = unidades.map((u) => {
      const btnExcluir = h(
        'button',
        {
          type: 'button',
          class: 'btn btn--danger btn--icon',
          'aria-label': `Excluir unidade ${u.nome}`,
          onClick: async () => {
            const confirmado = await confirmarModal({
              titulo: 'Remover unidade',
              mensagem: `Deseja remover "${u.nome}" do comparativo deste imóvel?`,
              textoConfirmar: 'Remover',
              perigoso: true,
            });
            if (!confirmado) return;
            try {
              await api.excluirUnidade(u.id);
              unidades = unidades.filter((item) => item.id !== u.id);
              renderLista();
              store.addToast(`Unidade "${u.nome}" removida.`);
            } catch {
              store.addToast('Erro ao remover unidade.', 'erro');
            }
          },
        },
        icon('lixeira'),
      );

      return h(
        'div',
        { class: `row ${u.destaque ? 'row--highlight' : ''}`, style: 'padding: var(--space-4) 0;' },
        h(
          'div',
          { class: 'row__main' },
          h(
            'div',
            {
              style:
                'font-size: var(--text-md); font-weight: var(--weight-semibold); color: var(--color-text);',
            },
            u.nome,
          ),
          h(
            'div',
            {
              style: 'font-size: var(--text-xs); color: var(--color-text-muted); margin-top: 2px;',
            },
            `${u.ocupantesEstimados} moradores · ${u.areaM2 || 60} m²`,
          ),
        ),
        u.consumoUltimoMes
          ? h(
              'div',
              { style: 'text-align: right; margin-right: var(--space-2);' },
              h(
                'div',
                {
                  class: 'mono',
                  style: 'font-size: var(--text-md); font-weight: var(--weight-bold);',
                },
                brl(u.consumoUltimoMes),
              ),
              h(
                'div',
                { style: 'font-size: var(--text-xs); color: var(--color-text-subtle);' },
                'último mês',
              ),
            )
          : null,
        btnExcluir,
      );
    });

    mount(containerLista, ...rows);
  };

  renderLista();

  // ── Modal de Edição do Imóvel e Tarifa ───────────────────
  const abrirEditorPredio = () => {
    let inNome: HTMLInputElement;
    let inCidade: HTMLInputElement;
    let inEstado: HTMLInputElement;
    let inTarifa: HTMLInputElement;

    const formEdicao = h(
      'form',
      {
        id: 'form-editar-predio',
        onSubmit: async (e: Event) => {
          e.preventDefault();
          const nome = inNome.value.trim();
          const cidade = inCidade.value.trim();
          const estado = inEstado.value.trim().toUpperCase();
          const tarifa = parseFloat(inTarifa.value.replace(',', '.'));

          if (!nome || !cidade || !estado || isNaN(tarifa) || tarifa <= 0) {
            store.addToast('Preencha todos os campos com valores válidos.', 'erro');
            return;
          }

          try {
            const atualizado = await api.atualizarPredio({
              nome,
              cidade,
              estado,
              tarifaVigenteAgua: tarifa,
            });
            store.predio = atualizado;
            store.notify();
            fechar();
            store.addToast('Dados do imóvel e tarifa atualizados!', 'sucesso');
            void router.reload();
          } catch {
            store.addToast('Erro ao atualizar dados do imóvel.', 'erro');
          }
        },
      },
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'field__label', for: 'edit-predio-nome' }, 'Nome do imóvel'),
        (inNome = h('input', {
          id: 'edit-predio-nome',
          class: 'input',
          value: predio?.nome || 'Condomínio Exemplo',
          required: true,
        })),
      ),
      h(
        'div',
        { class: 'grid grid--2', style: 'margin-top: var(--space-4);' },
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'field__label', for: 'edit-predio-cidade' }, 'Cidade'),
          (inCidade = h('input', {
            id: 'edit-predio-cidade',
            class: 'input',
            value: predio?.cidade || 'Anápolis',
            required: true,
          })),
        ),
        h(
          'div',
          { class: 'field' },
          h('label', { class: 'field__label', for: 'edit-predio-estado' }, 'UF'),
          (inEstado = h('input', {
            id: 'edit-predio-estado',
            class: 'input',
            maxlength: '2',
            value: predio?.estado || 'GO',
            required: true,
          })),
        ),
      ),
      h(
        'div',
        { class: 'field', style: 'margin-top: var(--space-4);' },
        h(
          'label',
          { class: 'field__label', for: 'edit-predio-tarifa' },
          'Tarifa vigente de água (R$/m³)',
        ),
        (inTarifa = h('input', {
          id: 'edit-predio-tarifa',
          class: 'input input--mono',
          type: 'number',
          step: '0.01',
          min: '0.1',
          value: String(predio?.tarifaVigenteAgua ?? 10.0),
          required: true,
        })),
        h(
          'span',
          { class: 'field__hint' },
          'Usada nas conversões de volume e na estimativa de custos.',
        ),
      ),
    );

    const btnCancelar = h(
      'button',
      { type: 'button', class: 'btn btn--ghost', onClick: () => fechar() },
      'Cancelar',
    );
    const btnSalvar = h(
      'button',
      { type: 'submit', form: 'form-editar-predio', class: 'btn' },
      'Salvar alterações',
    );

    const fechar = abrirModal({
      titulo: 'Editar imóvel e tarifa',
      conteudo: formEdicao,
      acoes: [btnCancelar, btnSalvar],
    });
  };

  // ── Faixa Limpa do Edifício ──────────────────────────────
  const faixaImovel = h(
    'section',
    { class: 'summary-strip' },
    h(
      'div',
      { class: 'summary-strip__item' },
      h('span', { class: 'summary-strip__label' }, 'Imóvel'),
      h('div', { class: 'summary-strip__value' }, predio?.nome || 'Condomínio Exemplo'),
    ),
    h(
      'div',
      { class: 'summary-strip__item' },
      h('span', { class: 'summary-strip__label' }, 'Localidade'),
      h(
        'div',
        { class: 'summary-strip__value' },
        `${predio?.cidade || 'Anápolis'} – ${predio?.estado || 'GO'}`,
      ),
    ),
    h(
      'div',
      { class: 'summary-strip__item' },
      h('span', { class: 'summary-strip__label' }, 'Unidades na amostra'),
      valorCountUnidades,
    ),
    h(
      'div',
      { class: 'summary-strip__item' },
      h('span', { class: 'summary-strip__label' }, 'Tarifa de água'),
      h(
        'div',
        { class: 'summary-strip__value mono', style: 'color: var(--color-brand-strong);' },
        `${brl(predio?.tarifaVigenteAgua ?? 10.0, { centavos: true })} / m³`,
      ),
    ),
  );

  // ── Formulário Lateral Limpo ─────────────────────────────
  let inputNome: HTMLInputElement;
  let inputPessoas: HTMLInputElement;
  let inputArea: HTMLInputElement;

  const formNovaUnidade = h(
    'form',
    {
      class: 'card',
      onSubmit: async (e: Event) => {
        e.preventDefault();
        const nome = inputNome.value.trim();
        if (!nome) return;

        const pessoas = parseInt(inputPessoas.value, 10) || 1;
        const area = parseFloat(inputArea.value) || 60;

        try {
          const criada = await api.criarUnidade({
            nome,
            ocupantesEstimados: pessoas,
            areaM2: area,
          });
          unidades.push(criada);
          inputNome.value = '';
          renderLista();
          store.addToast(`Unidade "${nome}" adicionada!`, 'sucesso');
        } catch {
          store.addToast('Erro ao criar unidade.', 'erro');
        }
      },
    },
    h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Nova unidade')),
    h(
      'div',
      { class: 'field' },
      h('label', { class: 'field__label' }, 'Identificação'),
      (inputNome = h('input', { class: 'input', placeholder: 'Ex: Apto 403', required: true })),
    ),
    h(
      'div',
      { class: 'grid grid--2', style: 'margin-top: var(--space-4);' },
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'field__label' }, 'Moradores'),
        (inputPessoas = h('input', {
          class: 'input input--mono',
          type: 'number',
          min: '1',
          value: '3',
          required: true,
        })),
      ),
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'field__label' }, 'Área (m²)'),
        (inputArea = h('input', {
          class: 'input input--mono',
          type: 'number',
          value: '68',
        })),
      ),
    ),
    h(
      'div',
      { style: 'margin-top: auto; padding-top: var(--space-5);' },
      h(
        'button',
        { type: 'submit', class: 'btn btn--block btn--lg' },
        icon('mais'),
        'Adicionar unidade',
      ),
    ),
  );

  const cardListaUnidades = h(
    'article',
    { class: 'card' },
    h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Unidades cadastradas')),
    containerLista,
  );

  return h(
    'div',
    { class: 'page' },
    h(
      'header',
      { class: 'page-header' },
      h(
        'div',
        null,
        h('h1', { class: 'page-header__title' }, 'Unidades e Imóvel'),
        h(
          'p',
          { class: 'page-header__subtitle' },
          'Gerencie os apartamentos ou setores usados para comparar o consumo.',
        ),
      ),
      h(
        'div',
        { class: 'page-header__actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn--ghost btn--sm',
            onClick: abrirEditorPredio,
          },
          icon('editar'),
          'Editar imóvel e tarifa',
        ),
      ),
    ),
    faixaImovel,
    h('div', { class: 'grid grid--main-aside' }, cardListaUnidades, formNovaUnidade),
  );
}
