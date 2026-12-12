import http from 'k6/http';

export default function cadastrarProduto(baseUrl, produto, token) {
  return http.post(
    `${baseUrl}/products`,
    JSON.stringify(produto),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );
}
