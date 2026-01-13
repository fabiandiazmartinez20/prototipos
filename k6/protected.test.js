import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 30,
  duration: '30s',
};

export default function () {
  // 1️⃣ Login
  const loginRes = http.post(
    'http://localhost:3000/auth/login',
    JSON.stringify({
      email: 'test@mail.com',
      password: '123456',
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  const token = loginRes.json('access_token');

  check(token, {
    'token recibido': (t) => t !== undefined,
  });

  // 2️⃣ Endpoint protegido
  const profileRes = http.get('http://localhost:3000/auth/profile', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  check(profileRes, {
    'perfil 200': (r) => r.status === 200,
    'perfil < 300ms': (r) => r.timings.duration < 300,
  });

  sleep(1);
}
