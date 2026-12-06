import http from 'k6/http';
import { check, sleep } from 'k6';

// Configuración de la prueba (Ramp-up)
export const options = {
  stages: [
    { duration: '30s', target: 20 },  // Sube de 0 a 20 usuarios en 30 segundos
    { duration: '1m', target: 50 },   // Sube a 50 usuarios y los mantiene 1 minuto
    { duration: '30s', target: 100 }, // Pico de 100 usuarios simultáneos
    { duration: '30s', target: 0 },   // Baja gradualmente a 0
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'], // El 95% de las peticiones debe responder en menos de 1s
    http_req_failed: ['rate<0.05'],    // Menos del 5% de errores permitidos
  },
};

export default function () {
  // Apunta directamente a tu API en Render
  const url = 'https://prufodis-ucen-apirest.onrender.com';

  const params = {
    headers: {
      'Content-Type': 'application/json',
      // 'Authorization': 'Bearer TU_TOKEN_SI_ES_NECESARIO',
    },
  };

  const res = http.get(url, params);

  // Verificar que el servidor responde con HTTP 200
  check(res, {
    'status es 200': (r) => r.status === 200,
  });

  // Simula el tiempo que un humano tarda en leer antes de hacer otro clic (1 a 3 segundos)
  sleep(Math.random() * 2 + 1);
}
