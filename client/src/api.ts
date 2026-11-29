import { createAuthClient } from 'better-auth/client';
import type {
  BpmLogRequest,
  BpmLogResponse,
  DayCompletionsResponse,
  DayPracticeTimeResponse,
  ErrorResponse,
  HealthResponse,
  ItemRequest,
  ItemResponse,
  LoginRequest,
  PracticeTimeAddRequest,
  PracticeTimeResponse,
  RoutineDayRequest,
  RoutineDayResponse,
  RoutineResponse,
  SignupRequest,
  TabRequest,
  TabResponse,
  UserResponse,
} from '@practice/shared';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ErrorResponse | null;
    throw new ApiError(res.status, body?.error ?? `${res.status} ${res.statusText}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const jsonBody = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const fetchHealth = () => request<HealthResponse>('/api/health');

export const fetchItems = () => request<ItemResponse[]>('/api/items');

export const createItem = (body: ItemRequest) =>
  request<ItemResponse>('/api/items', jsonBody('POST', body));

export const updateItem = (id: string, body: ItemRequest) =>
  request<ItemResponse>(`/api/items/${encodeURIComponent(id)}`, jsonBody('PUT', body));

export const deleteItem = (id: string) =>
  request<void>(`/api/items/${encodeURIComponent(id)}`, { method: 'DELETE' });

const bpmPath = (itemId: string) => `/api/items/${encodeURIComponent(itemId)}/bpm`;

export const fetchBpmLog = (itemId: string) => request<BpmLogResponse[]>(bpmPath(itemId));

export const logBpm = (itemId: string, body: BpmLogRequest) =>
  request<BpmLogResponse>(bpmPath(itemId), jsonBody('POST', body));

export const deleteBpmLog = (itemId: string, logId: string) =>
  request<void>(`${bpmPath(itemId)}/${encodeURIComponent(logId)}`, { method: 'DELETE' });

const tabPath = (itemId: string) => `/api/items/${encodeURIComponent(itemId)}/tab`;

export const fetchTab = (itemId: string) => request<TabResponse>(tabPath(itemId));

export const saveTab = (itemId: string, body: TabRequest) =>
  request<TabResponse>(tabPath(itemId), jsonBody('PUT', body));

export const fetchCompletions = (date: string) =>
  request<DayCompletionsResponse>(`/api/completions/${encodeURIComponent(date)}`);

export const setDone = (date: string, itemId: string, done: boolean) =>
  request<void>(`/api/completions/${encodeURIComponent(date)}/${encodeURIComponent(itemId)}`, {
    method: done ? 'PUT' : 'DELETE',
  });

const practiceTimePath = (date: string) => `/api/practice-time/${encodeURIComponent(date)}`;

export const fetchPracticeTime = (date: string) =>
  request<DayPracticeTimeResponse>(practiceTimePath(date));

/** With keepalive, the request still lands if the page is closing. */
export const addPracticeTime = (
  date: string,
  itemId: string,
  body: PracticeTimeAddRequest,
  keepalive = false,
) =>
  request<PracticeTimeResponse>(`${practiceTimePath(date)}/${encodeURIComponent(itemId)}`, {
    ...jsonBody('POST', body),
    keepalive,
  });

export const fetchRoutine = () => request<RoutineResponse>('/api/routine');

export const setRoutineDay = (day: number, body: RoutineDayRequest) =>
  request<RoutineDayResponse>(`/api/routine/${day}`, jsonBody('PUT', body));

// Better Auth's endpoints under /api/auth, on the same origin (Vite proxies /api in dev).
const authClient = createAuthClient();

type AuthError = { status: number; statusText: string; message?: string };

/** Unwraps a Better Auth client result, throwing ApiError like `request` does. */
async function authCall<T>(call: Promise<{ data: T | null; error: AuthError | null }>) {
  const { data, error } = await call;
  if (error)
    throw new ApiError(error.status, error.message ?? `${error.status} ${error.statusText}`);
  return data;
}

const toUser = ({ id, email, name }: UserResponse): UserResponse => ({ id, email, name });

/** For sign-in and sign-up, which answer with the user on success. */
async function authUser(
  call: Promise<{ data: { user: UserResponse } | null; error: AuthError | null }>,
) {
  const data = await authCall(call);
  if (!data) throw new ApiError(500, 'The server sent no user');
  return toUser(data.user);
}

/** The logged-in user, or null when there is no valid session. */
export async function fetchMe(): Promise<UserResponse | null> {
  const session = await authCall(authClient.getSession());
  return session ? toUser(session.user) : null;
}

export const login = (body: LoginRequest) => authUser(authClient.signIn.email(body));

export const signup = (body: SignupRequest) => authUser(authClient.signUp.email(body));

export const logout = async () => {
  await authCall(authClient.signOut());
};
