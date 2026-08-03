import {
  Kind,
  GraphQLError,
  type ValidationContext,
  type ASTVisitor,
  type FieldNode,
  type FragmentDefinitionNode,
  type OperationDefinitionNode,
  type SelectionNode,
} from "graphql";

/**
 * Simple field-cost analysis for GraphQL operations.
 * Default field cost = 1; list-like fields use `first` arg or a default fan-out.
 */
export function createQueryCostRule(options: {
  maxCost: number;
  listMultiplier?: number;
}): (context: ValidationContext) => ASTVisitor {
  const listMultiplier = options.listMultiplier ?? 10;

  return (context: ValidationContext): ASTVisitor => {
    let cost = 0;
    const fragments = new Map<string, FragmentDefinitionNode>();

    function walkSelection(selections: ReadonlyArray<SelectionNode>, depth: number): void {
      if (depth > 20) return;
      for (const sel of selections) {
        if (sel.kind === Kind.FIELD) {
          const field = sel as FieldNode;
          if (field.name.value.startsWith("__")) continue;
          let fieldCost = 1;
          if (
            /s$|Connection|edges|nodes|list|Posts|Members|Tickets|Entries/i.test(
              field.name.value,
            )
          ) {
            let first = listMultiplier;
            for (const arg of field.arguments ?? []) {
              if (arg.name.value === "first" && arg.value.kind === Kind.INT) {
                first = Math.min(Number(arg.value.value), 100);
              }
            }
            fieldCost = Math.max(1, Math.min(first, listMultiplier));
          }
          cost += fieldCost;
          if (field.selectionSet) {
            walkSelection(field.selectionSet.selections, depth + 1);
          }
        } else if (sel.kind === Kind.INLINE_FRAGMENT) {
          if (sel.selectionSet) {
            walkSelection(sel.selectionSet.selections, depth + 1);
          }
        } else if (sel.kind === Kind.FRAGMENT_SPREAD) {
          const def = fragments.get(sel.name.value);
          if (def?.selectionSet) {
            walkSelection(def.selectionSet.selections, depth + 1);
          }
        }
      }
    }

    return {
      OperationDefinition: {
        enter(node: OperationDefinitionNode) {
          for (const def of context.getDocument().definitions) {
            if (def.kind === Kind.FRAGMENT_DEFINITION) {
              fragments.set(def.name.value, def);
            }
          }
          if (node.selectionSet) {
            walkSelection(node.selectionSet.selections, 0);
          }
        },
        leave() {
          if (cost > options.maxCost) {
            context.reportError(
              new GraphQLError(
                `Query cost ${cost} exceeds maximum allowed cost of ${options.maxCost}`,
                {
                  extensions: {
                    code: "QUERY_COST_EXCEEDED",
                    cost,
                    maxCost: options.maxCost,
                  },
                },
              ),
            );
          }
        },
      },
    };
  };
}
