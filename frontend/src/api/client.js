//FETCH HELPER
const BASE_URL = "http://127.0.0.1:5000";


async function request(endpoint, options = {}) {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Something went wrong");
  }
  return data;
}

export const apiGet = (endpoint) => request(endpoint, { method: "GET" });

export const apiPost = (endpoint, payload) =>
  request(endpoint, { method: "POST", body: JSON.stringify(payload) });

export const apiPatch = (endpoint, payload = {}) =>
  request(endpoint, { method: "PATCH", body: JSON.stringify(payload) });

export const apiDelete = (endpoint) => request(endpoint, { method: "DELETE" });