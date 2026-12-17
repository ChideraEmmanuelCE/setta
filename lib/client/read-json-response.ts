export async function readJsonResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  const body = await response.text();
  if (!contentType.includes("application/json")) {
    if (response.status === 404) throw new Error("This Setta service route was not found. Refresh the page and try again.");
    if (response.status >= 500) throw new Error("Setta could not complete this request. The server is temporarily unavailable.");
    throw new Error("Setta received an unexpected server response. Please try again.");
  }
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new Error("Setta returned an unreadable response. Please try again.");
  }
}
