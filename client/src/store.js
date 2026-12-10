const TOKEN_KEY = "cp_token";

const api = async (path, options = {}) => {
  const token = localStorage.getItem(TOKEN_KEY);

  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
  } catch {
    throw new Error("Cannot reach the Campus Pulse server. Please verify the backend is running.");
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(`Unexpected response from server (${response.status}) at /api${path}.`);
  }

  const data = await response.json();

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/login")) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem("token");
    }
    throw new Error(data.error || data.message || `Server error (${response.status})`);
  }

  return data;
};

const persist = (data) => {
  if (!data?.token || !data?.user) {
    throw new Error("Invalid authentication payload received from server.");
  }
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.removeItem("token");
  return data.user;
};

export async function login(email, password) {
  const data = await api("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  return persist(data);
}

export async function signup(fields) {
  const data = await api("/auth/signup", {
    method: "POST",
    body: JSON.stringify(fields)
  });
  return persist(data);
}

export const register = signup;

export async function currentUser() {
  if (!localStorage.getItem(TOKEN_KEY)) return null;
  try {
    const data = await api("/auth/me");
    return data.user;
  } catch {
    return null;
  }
}

export async function updateProfile(fields) {
  const data = await api("/auth/me", {
    method: "PUT",
    body: JSON.stringify(fields)
  });
  return data.user;
}

export const logout = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("token");
};

export async function getHealth() {
  return api("/health");
}

export async function getStudents() {
  const data = await api("/students");
  return data.students;
}

export async function updateStudentRecords(studentId, records) {
  const data = await api(`/students/${studentId}/records`, {
    method: "PUT",
    body: JSON.stringify({ records })
  });
  return data.student;
}

export async function getRecords() {
  const data = await api("/records/me");
  return data.records;
}

export async function saveRecords(records) {
  const data = await api("/records/me", {
    method: "PUT",
    body: JSON.stringify({ records })
  });
  return data.records;
}

export async function getLeaves() {
  const data = await api("/leaves");
  return data.leaves;
}

export async function submitLeave(fields) {
  const data = await api("/leaves", {
    method: "POST",
    body: JSON.stringify(fields)
  });
  return data.leave;
}

export async function reviewLeave(id, status) {
  const data = await api(`/leaves/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });
  return data.leave;
}

export async function askAiCoach(summary) {
  const data = await api("/ai-advice", {
    method: "POST",
    body: JSON.stringify({ summary })
  });
  return data.advice;
}
