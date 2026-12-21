export async function academyRequest(path, body) {
  const response = await fetch('/api/' + path, {
    ...(body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Academy-Client': 'web' },
      body: JSON.stringify(body)
    }),
    signal: AbortSignal.timeout(15000)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.error || 'The request could not be completed.');
    error.status = response.status;
    throw error;
  }
  if (!result) throw new Error('The server returned an unexpected response. Please try again.');
  return result;
}
