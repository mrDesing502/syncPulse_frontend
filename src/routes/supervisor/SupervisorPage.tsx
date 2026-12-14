import { useCallback, useState } from "react";
import {
  clearSession,
  loadSession,
  saveSession,
  type SupervisorSession,
} from "../../supervisor/session";
import { AccessForm } from "./AccessForm";
import { Dashboard } from "./Dashboard";

export function SupervisorPage() {
  const [session, setSession] = useState<SupervisorSession | null>(loadSession);
  const [notice, setNotice] = useState<string | null>(null);

  const enter = useCallback((s: SupervisorSession) => {
    saveSession(s);
    setNotice(null);
    setSession(s);
  }, []);
  const logout = useCallback(() => {
    clearSession();
    setNotice(null);
    setSession(null);
  }, []);
  const unauthorized = useCallback(() => {
    clearSession();
    setNotice("La clave de supervisor fue rechazada (401). Vuelve a introducirla.");
    setSession(null);
  }, []);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Supervisor</h1>
      {session === null ? (
        <AccessForm onSubmit={enter} notice={notice} />
      ) : (
        <Dashboard
          key={`${session.eventId}:${session.adminKey}`}
          session={session}
          onLogout={logout}
          onUnauthorized={unauthorized}
        />
      )}
    </>
  );
}
