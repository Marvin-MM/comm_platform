import type { CodegenConfig } from "@graphql-codegen/cli";

const config: CodegenConfig = {
  // The backend schema modules are the transport source of truth. Codegen
  // plucks the `/* GraphQL */` SDL templates without importing server runtime.
  schema: "../backend/src/interfaces/graphql/schema/*.graphql.ts",
  documents: ["lib/graphql/documents/**/*.graphql"],
  generates: {
    "lib/graphql/generated/client/": {
      preset: "client",
      presetConfig: {
        fragmentMasking: false,
      },
      config: {
        enumsAsTypes: true,
        strictScalars: true,
        // Kept identical to the hooks output below. When the two diverged, a document using a
        // scalar mapped in only one of them failed `strictScalars` in the other, which reads
        // as an unrelated codegen error.
        scalars: {
          DateTime: "string",
          JSON: "unknown",
          File: "File",
        },
      },
    },
    // Compatibility layer while feature code is migrated to explicit
    // query-option factories. It is generated from the same real schema.
    "lib/graphql/generated/hooks.ts": {
      plugins: [
        {
          "typescript-operations": {
            preResolveTypes: true,
            scalars: {
              DateTime: "string",
              JSON: "unknown",
              File: "File",
            },
            strictScalars: true,
          },
        },
        {
          "typescript-react-query": {
            reactQueryVersion: 5,
            // Deliberately off. `exposeQueryKeys` generates a *second* keyspace
            // (`["OperationName", variables]`) alongside the one in `lib/backend/query-keys.ts`,
            // and a mutation invalidating the factory key would silently miss any query that
            // had registered under the generated one. Every call site passes an explicit
            // `queryKey`; removing the alternative makes that a property of the build rather
            // than a convention people have to remember.
            exposeQueryKeys: false,
            exposeFetcher: true,
            addInfiniteQuery: true,
            // documentMode graphQLTag produces gql``; string mode still wraps
            // TypedDocumentString in some versions — fetcher accepts string-like.
            documentMode: "string",
            fetcher: {
              func: "@/lib/graphql/fetcher#useFetchData",
              isReactHook: true,
            },
          },
        },
      ],
    },
  },
  ignoreNoDocuments: false,
  hooks: {
    afterAllFileWrite: ["prettier --write lib/graphql/generated"],
  },
};

export default config;
