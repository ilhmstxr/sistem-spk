import { ApiReference } from "@scalar/nextjs-api-reference";

const defaultApiKey = process.env.DEFAULT_API_KEY || "neo_live_default_key_2026";

export const GET = ApiReference({
  url: "/api/openapi.json",
  theme: "kepler",
  pageTitle: "NeoVendor DSS — Scalar API & Webservice Reference",
  authentication: {
    preferredSecurityScheme: "ApiKeyAuth",
    securitySchemes: {
      ApiKeyAuth: {
        value: defaultApiKey,
      },
    },
  },
});
