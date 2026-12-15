import { Compass } from "lucide-react";
import { Link } from "react-router";
import { buttonClasses } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { PageHeader } from "../components/ui/PageHeader";

export function Placeholder({ title, phase }: { title: string; phase: string }) {
  return (
    <>
      <PageHeader title={title} />
      <Card>
        <EmptyState
          icon={<Compass />}
          title={`Pendiente: ${phase}`}
          description="Esta pantalla aún no existe."
          action={
            <Link to="/" className={buttonClasses("secondary")}>
              Volver al inicio
            </Link>
          }
        />
      </Card>
    </>
  );
}
