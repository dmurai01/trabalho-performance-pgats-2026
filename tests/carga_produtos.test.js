import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { SharedArray } from 'k6/data';
import { Trend, Counter, Rate, Gauge } from 'k6/metrics';
import realizarLogin from '../helpers/requests/login.js';
import cadastrarProduto from '../helpers/requests/post_products.js';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const EMAIL = __ENV.EMAIL || 'admin@ecommerce.local';
const PASSWORD = __ENV.PASSWORD || '123456';

const produtos = new SharedArray('produtos', () =>
  JSON.parse(open('../fixtures/massa_de_dados.json'))
);

const postProductsDuration = new Trend('post_products_duration');
const postProductsReqs = new Counter('post_products_reqs');
const postProductsFailed = new Rate('post_products_failed');
const postProductsLastBodyLength = new Gauge('post_products_last_body_length');

export const options = {
  scenarios: {
    // MODELO FECHADO: carga baseada em quantidade de usuários virtuais.
    // Os "stages" fazem o Rampup (sobe), o platô (mantém) e o Rampdown (desce).
    modelo_fechado: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 10 }, 
        { duration: '20s', target: 10 }, 
        { duration: '5s', target: 0 },   
      ],
    },
    // MODELO ABERTO: carga baseada em throughput (iterações por segundo),
    // não importa quantos VUs sejam necessários para sustentar a taxa.
    modelo_aberto: {
      executor: 'constant-arrival-rate',
      rate: 10,
      timeUnit: '1s',
      duration: '20s',
      preAllocatedVUs: 20, // com sleep(1) e 10 it/s, cada VU fica ~1s ocupado
      maxVUs: 40,
      startTime: '40s', // começa depois que o modelo fechado terminou
    },
  },
  thresholds: {
    http_req_duration: ['avg<=400', 'p(95)<=800'],
    http_req_failed: [{ threshold: 'rate<=0.01', abortOnFail: true, delayAbortEval: '10s' }],
    checks: ['rate>=0.99'],
    post_products_duration: ['avg<=400'],
    post_products_failed: ['rate<=0.01'],
  },
};

export function setup() {
  const resLogin = realizarLogin(BASE_URL, EMAIL, PASSWORD);

  check(resLogin, {
    'login - status deve ser 200': (r) => r.status === 200,
  });

  return resLogin.json('token');
}

export default function (token) {
  const produto = produtos[Math.floor(Math.random() * produtos.length)];

  const nomeUnico = `${produto.name} ${exec.vu.idInTest}-${exec.vu.iterationInInstance}-${Date.now()}`;

  const resProduto = cadastrarProduto(
    BASE_URL,
    {
      name: nomeUnico,
      description: produto.description,
      categoryId: produto.categoryId,
      price: produto.price,
      stock: produto.stock,
    },
    token
  );

  postProductsDuration.add(resProduto.timings.duration);
  postProductsReqs.add(1);
  postProductsFailed.add(resProduto.status !== 201);
  postProductsLastBodyLength.add(resProduto.body.length);

  check(resProduto, {
    'POST /products - status deve ser 201': (r) => r.status === 201,
  });
  sleep(1);
}

export function teardown() {
  console.log('Fim do teste');
}
