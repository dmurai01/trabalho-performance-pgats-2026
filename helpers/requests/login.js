import http from 'k6/http';

export default function realizarLogin(baseUrl, email, password) {
  return http.post(
    `${baseUrl}/auth/login`,
    JSON.stringify({ email: email, password: password }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}
