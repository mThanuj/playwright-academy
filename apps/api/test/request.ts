import inject from 'light-my-request';
import { appPorts } from './helpers.ts';

// Supertest-style helper that drives the Express app in-process (no listening socket), so the
// API suite also runs where binding a local port is not allowed.
//
// Requests look like they come from the academy page: `Host: 127.0.0.1:<academy port>` unless a
// test sets another Host, and `send(object)` adds `Content-Type: application/json`. The API's
// local-origin guard refuses anything else (see src/local-origin.ts).
const academyHost = `127.0.0.1:${appPorts.port}`;
type Dispatch = Parameters<typeof inject>[0];
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface TestResponse {
  status: number;
  headers: Record<string, string | string[] | number | undefined>;
  text: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests read arbitrary JSON shapes
  body: any;
}

class TestRequest implements PromiseLike<TestResponse> {
  readonly #app: Dispatch;
  readonly #method: Method;
  readonly #url: string;
  readonly #headers: Record<string, string> = {};
  #payload: string | undefined;
  #expected: number | undefined;

  constructor(app: Dispatch, method: Method, url: string) {
    this.#app = app;
    this.#method = method;
    this.#url = url;
  }

  set(name: string, value: string): this {
    this.#headers[name.toLowerCase()] = value;
    return this;
  }

  send(body: unknown): this {
    if (typeof body === 'string') {
      this.#payload = body;
    } else {
      this.#payload = JSON.stringify(body);
      this.#headers['content-type'] ??= 'application/json';
    }
    return this;
  }

  expect(status: number): this {
    this.#expected = status;
    return this;
  }

  then<A = TestResponse, B = never>(
    onFulfilled?: ((value: TestResponse) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return this.#execute().then(onFulfilled, onRejected);
  }

  async #execute(): Promise<TestResponse> {
    const res = await inject(this.#app, {
      method: this.#method,
      url: this.#url,
      headers: { host: academyHost, ...this.#headers },
      ...(this.#payload === undefined ? {} : { payload: this.#payload }),
    });
    const isJson = String(res.headers['content-type'] ?? '').includes('application/json');
    const body: unknown = isJson && res.body ? JSON.parse(res.body) : {};
    if (this.#expected !== undefined && res.statusCode !== this.#expected) {
      throw new Error(
        `${this.#method} ${this.#url}: expected status ${this.#expected}, got ${res.statusCode}: ${res.body.slice(0, 500)}`,
      );
    }
    return { status: res.statusCode, headers: res.headers, text: res.body, body };
  }
}

export default function request(app: Dispatch) {
  return {
    get: (url: string) => new TestRequest(app, 'GET', url),
    post: (url: string) => new TestRequest(app, 'POST', url),
    put: (url: string) => new TestRequest(app, 'PUT', url),
    patch: (url: string) => new TestRequest(app, 'PATCH', url),
    delete: (url: string) => new TestRequest(app, 'DELETE', url),
  };
}
