import type { RouteObject } from "react-router";
import { Layout } from "./components/Layout";
import { Home } from "./routes/Home";
import { Placeholder } from "./routes/Placeholder";
import { GatePage } from "./routes/gate/GatePage";
import { SupervisorPage } from "./routes/supervisor/SupervisorPage";

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/puerta", element: <GatePage /> },
      { path: "/supervisor", element: <SupervisorPage /> },
      { path: "*", element: <Placeholder title="No encontrado" phase="ruta inexistente" /> },
    ],
  },
];
