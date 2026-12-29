import type { APIRequestContext, APIResponse } from '@playwright/test';
import { loggedStep } from './logger';

export class ApiActions {
  constructor(private readonly request: APIRequestContext) {}

  async get(
    path: string,
    options?: Parameters<APIRequestContext['get']>[1],
  ): Promise<APIResponse> {
    return loggedStep('Send API GET request', () => this.request.get(path, options));
  }

  async post(
    path: string,
    options?: Parameters<APIRequestContext['post']>[1],
  ): Promise<APIResponse> {
    return loggedStep('Send API POST request', () => this.request.post(path, options));
  }

  async put(
    path: string,
    options?: Parameters<APIRequestContext['put']>[1],
  ): Promise<APIResponse> {
    return loggedStep('Send API PUT request', () => this.request.put(path, options));
  }

  async patch(
    path: string,
    options?: Parameters<APIRequestContext['patch']>[1],
  ): Promise<APIResponse> {
    return loggedStep('Send API PATCH request', () => this.request.patch(path, options));
  }

  async delete(
    path: string,
    options?: Parameters<APIRequestContext['delete']>[1],
  ): Promise<APIResponse> {
    return loggedStep('Send API DELETE request', () => this.request.delete(path, options));
  }
}
