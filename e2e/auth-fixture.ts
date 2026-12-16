import { expect, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export async function createAccount(request: APIRequestContext) {
  const credentials = { email: `${randomUUID()}@example.test`, password: randomUUID() };
  const headers = { Origin: 'http://127.0.0.1:4173', 'X-MyShelf-Request': 'browser' };
  expect((await request.post('/api/users', { data: credentials, headers })).status()).toBe(201);
  return { credentials, headers };
}

export async function loginForTest(request: APIRequestContext) {
  const { credentials, headers } = await createAccount(request);
  expect((await request.post('/api/auth/login', { data: credentials, headers })).status()).toBe(200);
}
