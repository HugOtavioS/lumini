// Textos da ajuda contextual dos campos técnicos (SCRUM-115 / RNF03): uma
// frase sobre o que é e de onde tirar o valor, sem jargão.

export const fieldHelp = {
  consumerUnit: 'Número da instalação (UC) impresso na conta de luz. A concessionária usa esse número na homologação.',
  consumption: 'Média de consumo dos últimos 12 meses, em kWh. Está no histórico da conta de luz.',
  tariff: 'Valor pago por kWh, com impostos. Divida o valor da conta pelo consumo do mês se não souber.',
  connectionType: 'Monofásica (2 fios), bifásica (3 fios) ou trifásica (4 fios). Aparece na conta de luz e define o inversor compatível.',
  breaker: 'Corrente do disjuntor geral do padrão de entrada, em ampères (ex.: 40 A, 63 A).',
  roofArea: 'Área de uma água do telhado onde vão os painéis, em m². Meça comprimento × largura da superfície inclinada.',
  inclination: 'Ângulo do telhado em relação ao chão, em graus. Telhas cerâmicas costumam ficar entre 15° e 30°.',
  orientation: 'Para onde a face do telhado está voltada. No Brasil, a face Norte recebe mais sol.',
  shading: 'Parte da produção perdida por sombras de árvores, prédios ou caixas d’água ao longo do dia.',
  hsp: 'Horas de Sol Pleno: quantas horas por dia o sol equivale a 1.000 W/m². Vem da NASA POWER ou da base local.',
  kwp: 'Quilowatt-pico: potência dos painéis em condição ideal. É o "tamanho" do sistema.',
  losses: 'Perdas por calor, sujeira, cabos e sombreamento. Reduzem a energia que chega ao cliente.',
  markup: 'Acréscimo sobre o preço do catálogo só nesta proposta, dentro do limite da empresa.',
  discount: 'Desconto sobre o preço do catálogo só nesta proposta, dentro do limite da empresa.',
} as const;
