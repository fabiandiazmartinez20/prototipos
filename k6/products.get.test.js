import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    products_read: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '1m', target: 20 },
        { duration: '2m', target: 50 },
        { duration: '1m', target: 100 },
        { duration: '1m', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<300'],
  },
};

export default function () {
  const res = http.get('http://localhost:3000/products');

  check(res, {
    'status 200': (r) => r.status === 200,
  });

  sleep(1);
}
