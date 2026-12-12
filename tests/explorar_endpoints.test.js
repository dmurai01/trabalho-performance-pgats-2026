import http from 'k6/http';
import { check } from 'k6';
import exec from 'k6/execution';
import realizarLogin from '../helpers/requests/login.js';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const EMAIL = __ENV.EMAIL || 'admin@ecommerce.local';
const PASSWORD = __ENV.PASSWORD || '123456';

const degraus = [
  { duration: '2s', target: 10 },  { duration: '5s', target: 10 },
  { duration: '2s', target: 30 },  { duration: '5s', target: 30 },
  { duration: '2s', target: 60 },  { duration: '5s', target: 60 },
  { duration: '2s', target: 100 }, { duration: '5s', target: 100 },
  { duration: '2s', target: 0 },
];

function cenario(funcao, inicio) {
  return {
    executor: 'ramping-arrival-rate',
    exec: funcao,
    startRate: 5,
    timeUnit: '1s',
    preAllocatedVUs: 300,
    maxVUs: 500,
    startTime: inicio,
    stages: degraus,
  };
}

export const options = {
  scenarios: {
    produtos: cenario('listarProdutos', '0s'),
    pedidos: cenario('listarPedidos', '45s'),
    categorias: cenario('listarCategorias', '90s'),
    estoque: cenario('consultarEstoque', '135s'),
  },
  thresholds: {
    'http_req_duration{endpoint:get_products}': ['avg<=400'],
    'http_req_duration{endpoint:get_orders}': ['avg<=400'],
    'http_req_duration{endpoint:get_categories}': ['avg<=400'],
    'http_req_duration{endpoint:get_stock}': ['avg<=400'],
    'http_req_failed{endpoint:get_products}': ['rate<=0.01'],
    'http_req_failed{endpoint:get_orders}': ['rate<=0.01'],
    'http_req_failed{endpoint:get_categories}': ['rate<=0.01'],
    'http_req_failed{endpoint:get_stock}': ['rate<=0.01'],
  },
};

function degrau() {
  const seg = (Date.now() - exec.scenario.startTime) / 1000;
  if (seg >= 3 && seg < 7) return '10rps';
  if (seg >= 10 && seg < 14) return '30rps';
  if (seg >= 17 && seg < 21) return '60rps';
  if (seg >= 24 && seg < 28) return '100rps';
  return 'transicao';
}

export function setup() {
  const resLogin = realizarLogin(BASE_URL, EMAIL, PASSWORD);
  check(resLogin, { 'login - status deve ser 200': (r) => r.status === 200 });
  return resLogin.json('token');
}

export function listarProdutos() {
  const res = http.get(`${BASE_URL}/products?page=1&limit=10`, {
    tags: { endpoint: 'get_products', degrau: degrau() },
  });
  check(res, { 'GET /products - status deve ser 200': (r) => r.status === 200 });
}

export function listarPedidos(token) {
  const res = http.get(`${BASE_URL}/orders`, {
    headers: { Authorization: `Bearer ${token}` },
    tags: { endpoint: 'get_orders', degrau: degrau() },
  });
  check(res, { 'GET /orders - status deve ser 200': (r) => r.status === 200 });
}

export function listarCategorias() {
  const res = http.get(`${BASE_URL}/categories`, {
    tags: { endpoint: 'get_categories', degrau: degrau() },
  });
  check(res, { 'GET /categories - status deve ser 200': (r) => r.status === 200 });
}

export function consultarEstoque() {
  const res = http.get(`${BASE_URL}/products/1/stock`, {
    tags: { endpoint: 'get_stock', degrau: degrau() },
  });
  check(res, { 'GET /products/1/stock - status deve ser 200': (r) => r.status === 200 });
}
