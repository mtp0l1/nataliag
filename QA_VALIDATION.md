# QA_VALIDATION — Roteiro_OOH_Lite.xlsx

## Resumo

| Métrica | Valor |
|---|---|
| Abas na planilha | 1 (ROTEIRO) |
| Linhas de dados lidas | 574 |
| Pontos válidos plotados | **574 (100%)** |
| Pontos ignorados | 0 |
| Cidades | 5 |
| Formatos distintos | 8 |
| Linhas sem latitude/longitude/endereço/formato/cidade | 0 |
| Coordenadas fora do intervalo esperado (Brasil) | 0 |
| Latitude/longitude aparentemente invertidas | 0 |

Colunas identificadas automaticamente: `UF`, `CIDADE`, `ENDEREÇO`, `NUMERO`, `BAIRRO`, `LAT`, `LONG`, `FORMATO`. Nenhuma coluna essencial faltou.

## Cidades e formatos

| Cidade | UF | Pontos | Formatos |
|---|---|---|---|
| RIO DE JANEIRO | RJ | 270 | RELÓGIOS (122), MUB DIGITAL (64), BANCAS DE JORNAL (62), VLT (18), PAINEL DE LED (3), TERMINAL GENTILEZA (1) |
| SÃO PAUO ⚠ | SP | 283 | ABRIGO DE ÔNIBUS (183), RELÓGIO DE RUA (100) |
| NOVA IGUAÇU | RJ | 12 | PAINEL DE LED (12) |
| DUQUE DE CAXIAS | RJ | 7 | PAINEL DE LED (7) |
| SÃO JOÃO DE MERITI | RJ | 2 | PAINEL DE LED (2) |

## Problemas encontrados

### 1. Cidade grafada "SÃO PAUO" (possível erro de digitação) — 283 linhas
Todas as 283 linhas de SP trazem a cidade como **"SÃO PAUO"** (sem o "L"). Provável erro de digitação de "SÃO PAULO" na planilha da agência. **Decisão:** o valor original foi preservado em todo lugar (filtro, mapa, exports) — nada foi corrigido silenciosamente. [A VERIFICAR com a agência]

### 2. Coordenadas armazenadas como texto — 307 linhas
307 linhas têm LAT/LONG como texto (ex.: `'-22.871141'`) em vez de número. Todas usam ponto decimal e foram convertidas para número sem perda. Nenhuma coordenada com vírgula decimal foi encontrada. **Decisão:** conversão direta, sem alteração de valor.

### 3. Coluna NUMERO preenchida com texto de rua — 32 linhas
Nas linhas 5, 14, 29, 32, 38, 47, 48, 49, 54, 55, 59, 61, 63, 65, 70, 73, 74, 76, 81, 85, 87, 95, 96, 97, 98, 116, 117, 120, 121, 480, 514 e 548, a coluna NUMERO contém texto como "Avenida Ataúlfo De Paiva" em vez de um número — aparenta erro de preenchimento (arrasto de célula) na planilha original. **Decisão:** esse texto **não** foi concatenado ao endereço exibido (para não gerar endereços sem sentido), mas está preservado intacto em `rawData`. Os pontos foram plotados normalmente pelas coordenadas. [A VERIFICAR: o número real desses endereços]

### 4. Pontos com a mesma coordenada — 6 pares (12 pontos)
| Coordenada | Linhas | Situação |
|---|---|---|
| -22.99398, -43.36534 | 131, 149 | endereços diferentes, mesmo ponto no mapa |
| -23.61199, -46.67774 | 413, 414 | endereços vizinhos (Av. Santo Amaro 3225 e 3159), mesma coordenada |
| -23.609689, -46.667976 | 443, 575 | linha duplicada (mesmo endereço e formato) |
| -23.524053, -46.548658 | 493, 563 | linha duplicada (mesmo endereço e formato) |
| -23.586955, -46.682227 | 494, 498 | linha duplicada (mesmo endereço e formato) |
| -23.570147, -46.646027 | 543, 566 | linha duplicada (mesmo endereço e formato) |

**Decisão:** nenhum ponto foi descartado. O marcador exibe um contador ("2") e o popup lista **todos** os pontos daquela coordenada, cada um com seu formato e linha de origem. [A VERIFICAR: se as 4 linhas duplicadas de SP são pontos reais distintos (duas faces?) ou duplicidade no roteiro]

### 5. Endereços duplicados — 11 combinações
Além dos pares acima, há endereços repetidos com coordenadas diferentes (ex.: AVENIDA VIEIRA SOUTO 3×, AUTO ESTRADA LAGOA BARRA 3×, AV. PROF. FRANCISCO MORATO "100" 3×). São pontos distintos no mapa (coordenadas diferentes) — comportamento normal em OOH (várias faces na mesma via). Nada foi removido.

### 6. Formatos com nomes parecidos
"RELÓGIOS" (122, só RJ) e "RELÓGIO DE RUA" (100, só SP) são nomes diferentes na planilha. Podem ser o mesmo tipo de mobiliário com nomenclatura diferente por praça, mas **não foram unificados** — o critério de não juntar formatos sem confirmação prevaleceu. Cada um tem sua cor e seu filtro. [A VERIFICAR com a agência se devem ser tratados como um único formato]

Não há variações de caixa (ex.: "Outdoor"/"OUTDOOR") — todos os formatos vieram consistentemente em maiúsculas.

### 7. Espaços extras
Alguns endereços tinham espaços no fim (ex.: `AVENIDA VIEIRA SOUTO `). Foram normalizados (trim + colapso de espaços) apenas para exibição; o valor bruto permanece em `rawData`.

## Verificações automatizadas

- `test_harness.js` (Node): valida os **574 pares endereço↔formato** em popups e na lista lateral, popups multi-ponto em coordenadas compartilhadas, filtro por cidade, legenda por cidade e busca por endereço → todos passaram.
- Cross-check independente (Python): comparação linha a linha entre `data.js` e o xlsx original (endereço, formato, latitude) → **0 divergências**.

## Decisões consolidadas

1. Nenhuma linha foi descartada; 574/574 plotadas.
2. Nenhum dado foi inventado ou corrigido silenciosamente; anomalias estão listadas acima e os valores originais preservados em `rawData`.
3. Formato exibido em popup/badge/lista é sempre `formatoOriginal` da própria linha; `formatoNormalizado` (trim/uppercase) é usado apenas para agrupar filtro e legenda.
4. Endereço exibido = ENDEREÇO + NUMERO (quando NUMERO é numérico); caso contrário só ENDEREÇO.
