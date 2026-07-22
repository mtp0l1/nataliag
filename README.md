# Mapa OOH por cidade (Google Maps)

Mapa interativo dos pontos de mídia out of home do roteiro `Roteiro_OOH_Lite.xlsx` (aba ROTEIRO), construído com a **Google Maps JavaScript API**. Sem backend e sem login — mas requer uma API key do Google (gratuita para este volume de uso, veja abaixo).

## 1. Criar a API key do Google Maps (uma vez só)

1. Acesse https://console.cloud.google.com/ e entre com sua conta Google.
2. Crie um projeto (ou use um existente).
3. Ative o faturamento do projeto (o Google exige cartão, mas dá crédito mensal gratuito que cobre com folga um mapa de uso interno como este — milhares de aberturas por mês sem custo).
4. No menu, vá em **APIs e serviços → Biblioteca**, busque **Maps JavaScript API** e clique em **Ativar**.
5. Vá em **APIs e serviços → Credenciais → Criar credenciais → Chave de API**.
6. Copie a chave gerada.
7. Recomendado: em "Restrições da chave", restrinja a chave à API "Maps JavaScript API". Se for publicar o mapa em um site, restrinja também por domínio (HTTP referrer). Para abrir localmente (file:// ou localhost), deixe sem restrição de referrer.

## 2. Configurar

Abra o arquivo **`config.js`** e cole a chave:

```js
const GOOGLE_MAPS_API_KEY = "SUA_CHAVE_AQUI";
```

## 3. Abrir

Opção 1 — direto no navegador: duplo clique em `index.html`.

Opção 2 — servidor local simples:

```
cd mapa-ooh
python3 -m http.server 8000
```

Depois abra http://localhost:8000.

Sem a chave configurada, o mapa exibe um aviso, mas filtros, contadores, lista lateral e exportações continuam funcionando. Se a chave estiver errada ou a API desativada, aparece uma mensagem de falha de autenticação com instruções.

## Arquivos

| Arquivo | Descrição |
|---|---|
| `index.html` | Página principal |
| `config.js` | **API key do Google Maps (edite aqui)** |
| `styles.css` | Estilos |
| `app.js` | Lógica do mapa, filtros, legenda, popups, lista e exportações |
| `data.js` | Dados extraídos da planilha (574 pontos, com `rawData` preservando a linha original) |
| `data.geojson` | Mesmos dados em GeoJSON (QGIS, Kepler.gl, Google My Maps etc.) |
| `city-summary.json` | Resumo por cidade (total e contagem por formato) |
| `QA_VALIDATION.md` | Relatório de validação dos dados |
| `extract.py` | Script que gerou `data.js` a partir da planilha (reprodutibilidade) |
| `test_harness.js` | Teste automatizado (verifica correspondência endereço↔formato em todos os 574 pontos) |

## Como usar

- **Cidade**: selecione no dropdown. O mapa centraliza na cidade, mostra só os pontos dela e atualiza contadores, legenda, chips de formato e lista lateral.
- **Formatos**: clique nos chips para ligar/desligar formatos. A contagem ao lado de cada chip é da cidade selecionada.
- **Busca**: filtra por endereço ou bairro dentro da seleção atual.
- **Ver todos**: limpa cidade, formatos e busca.
- **Marcadores**: pino colorido = formato (mesma cor na legenda, chips e badges). Pinos com número indicam mais de um ponto na mesma coordenada; o popup lista todos, cada um com seu formato. O mapa inclui Street View e visão de satélite (controles nativos do Google Maps).
- **Popup**: endereço, bairro, cidade/UF, formato (badge colorido), coordenadas e a linha original da planilha.
- **Lista lateral**: pontos da seleção atual, cada um com badge de formato e botão "Ver no mapa" (centraliza e abre o popup).
- **Exportar**: botões no topo baixam CSV ou GeoJSON dos pontos filtrados, ou copiam um resumo textual da cidade.

## Garantia endereço ↔ formato

Cada ponto em `data.js` carrega `endereco`, `formatoOriginal` e `sourceRow` vindos da mesma linha da planilha; o app nunca infere formato. O teste `test_harness.js` (execute com `node test_harness.js`) valida os 574 pares endereço↔formato em popups e lista, além de filtros, legenda e busca. Um cross-check independente em Python confirmou 0 divergências entre `data.js` e o xlsx.

## Melhorias futuras

- Clustering (MarkerClusterer) se o roteiro crescer para milhares de pontos.
- Migração para AdvancedMarkerElement (requer Map ID no Google Cloud).
- Restrição da chave por domínio ao publicar em produção.
