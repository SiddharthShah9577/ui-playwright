import type { APIRequestContext, APIResponse } from '@playwright/test';
import { info, loggedStep } from './logger';

export class ApiActions {
  constructor(private readonly request: APIRequestContext) {}

  async get(
    path: string,
    options?: Parameters<APIRequestContext['get']>[1],
  ): Promise<APIResponse> {
    return this.send('GET', path, () => this.request.get(path, options));
  }

  async post(
    path: string,
    options?: Parameters<APIRequestContext['post']>[1],
  ): Promise<APIResponse> {
    return this.send('POST', path, () => this.request.post(path, options));
  }

  async put(
    path: string,
    options?: Parameters<APIRequestContext['put']>[1],
  ): Promise<APIResponse> {
    return this.send('PUT', path, () => this.request.put(path, options));
  }

  async patch(
    path: string,
    options?: Parameters<APIRequestContext['patch']>[1],
  ): Promise<APIResponse> {
    return this.send('PATCH', path, () => this.request.patch(path, options));
  }

  async delete(
    path: string,
    options?: Parameters<APIRequestContext['delete']>[1],
  ): Promise<APIResponse> {
    return this.send('DELETE', path, () => this.request.delete(path, options));
  }

  private send(method: string, path: string, request: () => Promise<APIResponse>): Promise<APIResponse> {
    const address = toLoggedAddress(path);
    return loggedStep(`Send API ${method} request to ${address}`, async () => {
      const response = await request();
      info(`API ${method} ${address} responded ${`${response.status()} ${response.statusText()}`.trim()}`);
      return response;
    });
  }
}

/** Leaves out the query and any user name or password in the address, because both can hold secrets. */
function toLoggedAddress(path: string): string {
  return path.replace(/[?#].*$/s, '').replace(/^([a-z][a-z\d+.-]*:)?\/\/[^/]*@/i, '$1//');
}
