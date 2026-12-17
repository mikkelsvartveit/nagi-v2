import { createFileRoute } from "@tanstack/react-router";

import { api } from "#/api";

const handle = ({ request }: { request: Request }) => api.fetch(request);

export const Route = createFileRoute("/api/v1/$")({
  server: {
    handlers: {
      GET: handle,
      POST: handle,
      PUT: handle,
      PATCH: handle,
      DELETE: handle,
      OPTIONS: handle,
    },
  },
});
