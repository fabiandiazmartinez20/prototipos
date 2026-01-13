import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 100,
  duration: '30s',
};

export default function () {
  const res = http.post(
    'http://localhost:3000/auth/login',
    JSON.stringify({
      email: 'juan@raicezmix.com',
      password: '123456',
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  check(res, {
    'status ok': (r) => r.status === 200 || r.status === 201,
    'token existe': (r) => r.json('access_token') !== undefined,
    'login < 500ms': (r) => r.timings.duration < 500,
  });

  sleep(1);
}
