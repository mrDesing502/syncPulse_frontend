import type { RouteObject } from "react-router";
import { Layout } from "./components/Layout";
import { Home } from "./routes/Home";
import { Placeholder } from "./routes/Placeholder";
import { GatePage } from "./routes/gate/GatePage";

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/puerta", element: <GatePage /> },
      { path: "/supervisor", element: <Placeholder title="Supervisor" phase="Fase 3" /> },
      { path: "*", element: <Placeholder title="No encontrado" phase="ruta inexistente" /> },
    ],
  },
];
