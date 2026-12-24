const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function checkBackend() {
  const response = await fetch(`${baseUrl}/api/pos3/status`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Backend unavailable');
  const data = await response.json();
  if (data.pos !== 'pos3' || data.status !== 'scaffold') {
    throw new Error('Unexpected POS backend');
  }
  return data;
}
