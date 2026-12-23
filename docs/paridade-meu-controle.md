# Paridade Meu Controle Financeiro × WeFinance (clone do Cleyton)

Critério: comportamento de cálculos, faturas, cartões e lançamento iguais ao
validado no Meu Controle, mantendo as ideias do WeFinance (casa/divisões,
colaboração, RLS, Pluggy futuro, assinatura). Produção/Gabriel intocados.

## Já existia no WeFinance (conferido em código + testes)
- Resultado do mês sem transferência/pagamento de fatura; saldo disponível
  sem cofrinho; fatura derivada com fechamento/vencimento, parcial, estorno
  ligado à compra; parcelado pela fatura com prévia; divisão/Acerto WhatsApp
  com Pix; voz/frase pt-BR; boleto/carnê/cupom QR + SEFAZ; OFX/CSV/XLSX com
  dedup; PDF/CSV fatura completa; fixas idempotentes; desfazer exclusões;
  listas decrescentes; RLS/isolamento; setup guiado.

## Aplicado nesta rodada (branch paridade-meu-controle)
1. Lançar com 4 tipos visíveis (Despesa, Receita, Transferência, Estorno),
   sem títulos numerados, data, já pago só em conta, à vista/parcelado com
   prévia de faturas, dividir logo abaixo do parcelado, chips de categoria,
   valores rápidos, resumo "Confira:" e últimos lançamentos com busca 50/100/200.
2. Contas/Cartões: cards de conta e + discreto em conta e cartão abrindo
   folha de lançamento por cima; ao salvar, volta com valor atualizado.
3. Sininho: vencidos primeiro, próximos 7 dias, pagar agora, novidades depois.
4. Desktop: sidebar com todos os menus abertos e recolhível; Adicionar app
   por último no Mais/sidebar (Android/iPhone/computador); tema claro/escuro/auto.
5. Minha casa/Ajustes em grupos recolhidos com +; PIN e Face ID locais; tour.
6. Início: Entrou/Saiu/Resultado tocáveis para composição no extrato do mês.
7. Cartão: filtro A pagar/Pagos/Todas + mês, fatura completa com itens.
8. Exclusão de parcelado/recorrente com escopo somente esta / esta e
   próximas / todas, com desfazer pelo retrato existente.
9. Cofrinho CDI: rendimento líquido de IR regressivo, IOF só na retirada
   antes de 30 dias (lib + testes com o cenário validado R$ 5.007,55/130%).
10. OCR da foto do cupom no aparelho quando não há código legível.
11. Idioma/moeda de exibição sem converter valores; contador anônimo
    agregado desligável + página de privacidade.

## Restante honesto
- Cofrinho: persistir %CDI/lotes e creditar rendimento diário automático no
  banco (lib de cálculo pronta e testada; falta migration + job).
- Restaurar backup a partir do JSON baixado (exportar já existe).
- i18n completo das telas EN/ES (seletor e moeda prontos; textos ainda pt-BR).
- Telefone da pessoa no WhatsApp do acerto e Pix por pessoa.
- Push real e Open Finance/Pluggy: etapas futuras com receita, como decidido.
