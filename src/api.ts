export type ApiTestResult = {
  wpm: number;
  accuracy: number;
  correct: number;
  errors: number;
  duration: number;
  date: string;
  keyErrors?: Record<string, number>;
};

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function token() {
  return localStorage.getItem("tm-access-token");
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token()) headers.set("Authorization", `Bearer ${token()}`);
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body as T;
}

export async function register(name: string, email: string, password: string) {
  const result = await apiRequest<{ user: unknown; accessToken: string; refreshToken: string }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
  localStorage.setItem("tm-access-token", result.accessToken);
  localStorage.setItem("tm-refresh-token", result.refreshToken);
  return result;
}

export async function login(email: string, password: string) {
  const result = await apiRequest<{ user: unknown; accessToken: string; refreshToken: string }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  localStorage.setItem("tm-access-token", result.accessToken);
  localStorage.setItem("tm-refresh-token", result.refreshToken);
  return result;
}

export function logout() {
  localStorage.removeItem("tm-access-token");
  localStorage.removeItem("tm-refresh-token");
}

export function saveTestResult(result: ApiTestResult) {
  return apiRequest<{ id: string }>("/api/tests", {
    method: "POST",
    body: JSON.stringify(result),
  });
}

export function loadProgress() {
  return apiRequest<{ results: ApiTestResult[]; progress: Record<string, number> }>("/api/progress");
}

export function loadProfile() {
  return apiRequest<{ user: { id: string; name: string; email: string; role: string } }>("/api/me");
}

export function updateProfile(name: string, theme?: "dark" | "light") {
  return apiRequest<{ user: { id: string; name: string; email: string; role: string } }>("/api/me", {
    method: "PATCH",
    body: JSON.stringify({ name, theme }),
  });
}

export function saveActivity(type: "lesson" | "game", xp = 10, lessonId?: number) {
  return apiRequest<{ ok: boolean }>("/api/activity", {
    method: "POST",
    body: JSON.stringify({ type, xp, lessonId }),
  });
}

export function loadLeaderboard() {
  return apiRequest<{ rows: { rank: number; name: string; wpm: number; accuracy: number }[] }>("/api/leaderboard");
}

export function loadRooms() {
  return apiRequest<{ rooms: { id: string; name: string; duration: number; players: unknown[] }[] }>("/api/rooms");
}

export function createRoom(name: string, duration = 60) {
  return apiRequest<{ id: string; name: string }>("/api/rooms", {
    method: "POST",
    body: JSON.stringify({ name, duration }),
  });
}

export function joinRoom(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/rooms/${id}/join`, { method: "POST", body: "{}" });
}

export function loadAdminStats() {
  return apiRequest<{ totalUsers: number; testsCompleted: number; activeToday: number }>("/api/admin/stats");
}
