const API_BASE_URL = 'http://localhost:4000/api/logs';

const getHeaders = () => {
  const token = useCookie('auth_token').value;
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};

export const getActivityLogs = async () => {
  const res = await fetch(`${API_BASE_URL}/activity`, { headers: getHeaders() });
  const data = await res.json();
  if (!data.success) throw new Error(data.message);
  return data.data;
};

export const getExpenseLogs = async () => {
  const res = await fetch(`${API_BASE_URL}/expenses`, { headers: getHeaders() });
  const data = await res.json();
  if (!data.success) throw new Error(data.message);
  return data.data;
};
