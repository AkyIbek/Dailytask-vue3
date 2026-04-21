import { app } from '../app.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await response.json() : await response.text();

  return { response, body };
}

const server = app.listen(0, '127.0.0.1');

try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;
  const suffix = Date.now();
  const credentials = {
    username: `dailytask_${suffix}`,
    email: `dailytask_${suffix}@example.com`,
    password: '123456',
  };

  const registerResult = await requestJson(`${baseUrl}/auth/register`, {
    method: 'POST',
    body: JSON.stringify(credentials),
  });

  assert(registerResult.response.ok, `Register failed: ${JSON.stringify(registerResult.body)}`);
  assert(registerResult.body.token, 'Register response did not include token');

  const loginResult = await requestJson(`${baseUrl}/auth/login`, {
    method: 'POST',
    body: JSON.stringify({
      email: credentials.email,
      password: credentials.password,
    }),
  });

  assert(loginResult.response.ok, `Login failed: ${JSON.stringify(loginResult.body)}`);
  assert(loginResult.body.token, 'Login response did not include token');

  const authHeader = {
    Authorization: `Bearer ${loginResult.body.token}`,
  };

  const createTaskResult = await requestJson(`${baseUrl}/todos`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      title: 'Smoke task',
      description: 'Auto-generated smoke test',
      plannedDate: '2026-04-20',
      startTime: '09:00',
      endTime: '10:30',
      subtasks: ['First step', 'Second step'],
    }),
  });

  assert(createTaskResult.response.ok, `Create task failed: ${JSON.stringify(createTaskResult.body)}`);
  assert(createTaskResult.body.subtasks?.length === 2, 'Task was created without expected subtasks');

  const listResult = await requestJson(`${baseUrl}/todos?date=2026-04-20`, {
    headers: authHeader,
  });

  assert(listResult.response.ok, `Fetch tasks failed: ${JSON.stringify(listResult.body)}`);
  assert(Array.isArray(listResult.body), 'Fetch tasks did not return an array');
  assert(listResult.body.some((task) => task.title === 'Smoke task'), 'Created task not found in daily list');

  console.log('Smoke test passed');
} finally {
  await new Promise((resolve) => server.close(resolve));
}
