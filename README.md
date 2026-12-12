# Desafio de Testes de Performance com K6 – API de E-commerce

Projeto de teste de performance feito com **k6** na API
[ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api).

## Rotas utilizadas

| Rota | Onde | Para quê |
|---|---|---|
| `POST /auth/login` | `setup` | Fazer login uma única vez e obter o token |
| `POST /products` | função `default` | Cadastrar produtos (rota protegida, usa o token) |

## Estrutura do projeto

```
├── tests/
│   ├── carga_produtos.test.js              # teste principal (todos os conceitos)
│   └── explorar_endpoints.test.js          # teste para verificar endpoints com lentidão ou erros (endpoints fora do SLO)
├── helpers/
│   └── requests/
│       ├── login.js                        # request de login modularizada
│       └── post_products.js                # request de cadastro de produto modularizada
├── fixtures/
│   └── massa_de_dados.json                 # massa de dados
├── reports/
│   ├── relatorio_dashboard.html            # web dashboard do teste principal
│   └── relatorio_dashboard_bonus.html      # web dashboard do teste do bônus
└── README.md
```

## Como rodar

**1. Subir a API** (precisa de Node 18+), em outra pasta/terminal:

```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api
cd ecommerce_performance_lab_api
npm install
npm start        # sobe em http://localhost:3000
```

> OBS: reinicie a API antes de cada execução (os dados ficam em memória e a API mede requisições por segundo).

**2. Rodar o teste principal** (na raiz deste projeto):

```bash
k6 run tests/carga_produtos.test.js
```

Usando outra URL ou outro usuário (variáveis de ambiente):

```bash
k6 run --env BASE_URL=http://localhost:3000 --env EMAIL=admin@ecommerce.local --env PASSWORD=123456 tests/carga_produtos.test.js
```

**3. Rodar gerando o Web Dashboard em HTML**

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=reports/relatorio_dashboard.html K6_WEB_DASHBOARD_PERIOD=2s k6 run tests/carga_produtos.test.js
```

**4. Rodar o teste de explorar os alguns endpoints escolhidos** 

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=reports/relatorio_dashboard_bonus.html K6_WEB_DASHBOARD_PERIOD=2s k6 run tests/explorar_endpoints.test.js
```

---

## Onde cada conceito foi aplicado

| # | Conceito | Onde foi aplicado | Explicação |
|---|---|---|---|
| 1 | **Rampup e Rampdown (stages)** | `tests/carga_produtos.test.js`, cenário `modelo_fechado`, propriedade `stages` | 10s subindo de 0 a 10 VUs (rampup), 20s mantendo 10 VUs, 5s descendo a 0 (rampdown). |
| 2 | **Think Time (sleep)** | `tests/carga_produtos.test.js`, função `default` | `sleep(1)` simula 1 segundo de "pensamento" do usuário entre uma iteração e outra. |
| 3 | **Checks** | `tests/carga_produtos.test.js`, `setup` e função `default` | Valida `status 200` no login e `status 201` no cadastro do produto. |
| 4 | **Thresholds** | `tests/carga_produtos.test.js`, `options.thresholds` | `http_req_duration` ≤ 400ms e p(95) ≤ 800ms, `http_req_failed` ≤ 1% (com `abortOnFail`), `checks` ≥ 99% e thresholds nas métricas customizadas. Valores baseados no SLO da API. |
| 5 | **Geração dinâmica de dados únicos** | `tests/carga_produtos.test.js`, constante `nomeUnico` | O nome do produto é composto por `exec.vu.idInTest` + `exec.vu.iterationInInstance` + `Date.now()`. Dentro de uma execução o id do VU com a iteração nunca repete, e o `Date.now()` evita repetição entre execuções. *(Obs.: esta API aceita nomes de produto repetidos, mas o nome único garante que cada cadastro será um dado novo.)* |
| 6 | **Reaproveitamento de dados de outra request** | `tests/carga_produtos.test.js`, `setup` e função `default` (parâmetro `token`) | O token vem da resposta do `POST /auth/login` (`resLogin.json('token')`) e é usado no header `Authorization: Bearer` do `POST /products`. |
| 7 | **Variáveis de ambiente** | `tests/carga_produtos.test.js` | `__ENV.BASE_URL`, `__ENV.EMAIL` e `__ENV.PASSWORD`, com valor padrão usando `||` (ex.: `http://localhost:3000`). |
| 8 | **Massa de dados externa com SharedArray (Data Driven Test)** | `fixtures/massa_de_dados.json` e `tests/carga_produtos.test.js` | O JSON é lido com `new SharedArray(...)` + `open()` + `JSON.parse`. Cada iteração sorteia um produto com `Math.random()`. |
| 9 | **Função setup** | `tests/carga_produtos.test.js`, `export function setup()` | Faz o login **uma única vez** antes da carga e retorna o token, que a função `default` recebe como parâmetro. Assim o login não entra na medição do cadastro. |
| 10 | **Métricas customizadas** | `tests/carga_produtos.test.js`, declaradas nas linhas 16–19 e alimentadas nas linhas 82–85 | `Trend` (`post_products_duration`), `Counter` (`post_products_reqs`), `Rate` (`post_products_failed`) e `Gauge` (`post_products_last_body_length`). |
| 11 | **Modelo fechado (usuários virtuais)** | `tests/carga_produtos.test.js`, cenário `modelo_fechado` | Executor `ramping-vus`: a carga é definida pela **quantidade de VUs** (até 10). |
| 12 | **Modelo aberto (throughput)** | `tests/carga_produtos.test.js`, cenário `modelo_aberto` | Executor `constant-arrival-rate`: **10 iterações por segundo** durante 20s, com `preAllocatedVUs` e `maxVUs`. Começa em `startTime: '40s'`, depois do modelo fechado. |
| 13 | **Modularização** | `helpers/requests/login.js` e `helpers/requests/post_products.js` | Cada request virou uma função exportada e é importada nos testes. O login também é reutilizado no teste do bônus. |

### Web Dashboard
O arquivo `reports/relatorio_dashboard.html` é o dashboard de uma execução do teste principal.

---

## Bônus – endpoints fora do SLO

**SLO:** duração média ≤ 400ms e taxa de erros ≤ 1%.

Teste: `tests/explorar_endpoints.test.js` (modelo aberto, um endpoint por vez, com tag `endpoint` e thresholds por tag).
Dashboard: `reports/relatorio_dashboard_bonus.html`. 

